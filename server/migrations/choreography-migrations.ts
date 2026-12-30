import { allQuery, getQuery, runQuery, withTransaction } from '../scripts/db.ts';
import { stepSheetRefFromText } from '../features/copperknob/operations.ts';

type Migration = { id: string; up: () => Promise<void> };
type NamedRow = { name: string };
type IdRow = { id: number };

const dbName = 'choreography';

async function runSequential<T>(items: T[], action: (item: T) => Promise<void>): Promise<void> {
  await items.reduce((previous, item) => previous.then(() => action(item)), Promise.resolve());
}

async function ensureMigrationTable(): Promise<void> {
  await runQuery(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    [],
    dbName,
  );
}

async function hasMigration(id: string): Promise<boolean> {
  const row = await getQuery<{ id: string }>(
    `SELECT id FROM schema_migrations WHERE id = ?`,
    [id],
    dbName,
  );
  return Boolean(row);
}

const migrations: Migration[] = [
  {
    id: '001_create_choreography_core_schema',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS levels (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          value INTEGER NOT NULL DEFAULT 0
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS choreographies (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          step_sheet_link TEXT,
          demo_video_url TEXT,
          tutorial_video_url TEXT,
          count INTEGER,
          wall_count INTEGER,
          level_id INTEGER NOT NULL,
          creation_year INTEGER,
          tag_information TEXT,
          restart_information TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (level_id) REFERENCES levels(id)
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS authors (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS choreography_authors (
          choreography_id INTEGER NOT NULL,
          author_id INTEGER NOT NULL,
          PRIMARY KEY (choreography_id, author_id),
          FOREIGN KEY (choreography_id) REFERENCES choreographies(id) ON DELETE CASCADE,
          FOREIGN KEY (author_id) REFERENCES authors(id)
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS step_figures (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS choreography_step_figures (
          choreography_id INTEGER NOT NULL,
          step_figure_id INTEGER NOT NULL,
          PRIMARY KEY (choreography_id, step_figure_id),
          FOREIGN KEY (choreography_id) REFERENCES choreographies(id) ON DELETE CASCADE,
          FOREIGN KEY (step_figure_id) REFERENCES step_figures(id)
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.choreography_tags (
          choreography_id INTEGER NOT NULL,
          tag_id INTEGER NOT NULL,
          PRIMARY KEY (choreography_id, tag_id)
        )`,
        [],
        dbName,
      );
    },
  },
  {
    id: '002_seed_default_levels',
    up: async () => {
      const valueColumn = await getQuery<NamedRow>(
        `SELECT name FROM pragma_table_info('levels') WHERE name = 'value'`,
        [],
        dbName,
      );

      const defaultLevels: [string, number][] = [
        ['UNKNOWN', 0],
        ['ABSOLUTE BEGINNER', 10],
        ['EASY BEGINNER', 20],
        ['BEGINNER', 30],
        ['HIGH BEGINNER', 40],
        ['LOW IMPROVER', 50],
        ['EASY IMPROVER', 60],
        ['IMPROVER', 70],
        ['HIGH IMPROVER', 80],
        ['LOW INTERMEDIATE', 90],
        ['EASY INTERMEDIATE', 100],
        ['INTERMEDIATE', 110],
        ['HIGH INTERMEDIATE', 120],
        ['LOW ADVANCED', 130],
        ['EASY ADVANCED', 140],
        ['ADVANCED', 150],
        ['HIGH ADVANCED', 160],
      ];

      await runSequential(defaultLevels, async ([name, value]) => {
        const existing = await getQuery<IdRow>(
          `SELECT id FROM levels WHERE UPPER(name) = UPPER(?) LIMIT 1`,
          [name],
          dbName,
        );

        if (existing) {
          return;
        }

        if (valueColumn) {
          await runQuery(
            `INSERT OR IGNORE INTO levels (name, value) VALUES (?, ?)`,
            [name, value],
            dbName,
          );
        } else {
          await runQuery(`INSERT OR IGNORE INTO levels (name) VALUES (?)`, [name], dbName);
        }
      });
    },
  },
  {
    id: '003_ensure_personal_tags_schema_and_backfill',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.choreography_tags (
          choreography_id INTEGER NOT NULL,
          tag_id INTEGER NOT NULL,
          PRIMARY KEY (choreography_id, tag_id)
        )`,
        [],
        dbName,
      );

      const legacyTagsTable = await getQuery<NamedRow>(
        `SELECT name FROM main.sqlite_master WHERE type = 'table' AND name = 'tags'`,
        [],
        dbName,
      );
      const legacyJunctionTable = await getQuery<NamedRow>(
        `SELECT name FROM main.sqlite_master WHERE type = 'table' AND name = 'choreography_tags'`,
        [],
        dbName,
      );

      if (legacyTagsTable && legacyJunctionTable) {
        await runQuery(
          `INSERT OR IGNORE INTO personal_data.tags (id, name)
           SELECT id, name FROM main.tags`,
          [],
          dbName,
        );

        await runQuery(
          `INSERT OR IGNORE INTO personal_data.choreography_tags (choreography_id, tag_id)
           SELECT choreography_id, tag_id FROM main.choreography_tags`,
          [],
          dbName,
        );
      }
    },
  },
  {
    id: '004_add_level_value_and_backfill',
    up: async () => {
      const valueColumn = await getQuery<NamedRow>(
        `SELECT name FROM pragma_table_info('levels') WHERE name = 'value'`,
        [],
        dbName,
      );

      if (!valueColumn) {
        await runQuery(`ALTER TABLE levels ADD COLUMN value INTEGER`, [], dbName);
      }

      const defaults: [string, number][] = [
        ['Beginner', 10],
        ['Intermediate', 20],
        ['Advanced', 30],
        ['Experienced', 40],
      ];

      await runSequential(defaults, async ([name, value]) => {
        await runQuery(
          `UPDATE levels SET value = ? WHERE name = ? AND value IS NULL`,
          [value, name],
          dbName,
        );
      });

      const maxValueRow = await getQuery<{ max_value: number | string | null }>(
        `SELECT COALESCE(MAX(value), 0) AS max_value FROM levels WHERE value IS NOT NULL`,
        [],
        dbName,
      );

      let nextValue = Number(maxValueRow?.max_value || 0) + 10;
      const levelsWithoutValue = await allQuery<IdRow>(
        `SELECT id FROM levels WHERE value IS NULL ORDER BY id ASC`,
        [],
        dbName,
      );

      await runSequential(levelsWithoutValue, async (level) => {
        await runQuery(`UPDATE levels SET value = ? WHERE id = ?`, [nextValue, level.id], dbName);
        nextValue += 10;
      });
    },
  },
  {
    id: '005_ensure_canonical_level_catalog',
    up: async () => {
      const valueColumn = await getQuery<NamedRow>(
        `SELECT name FROM pragma_table_info('levels') WHERE name = 'value'`,
        [],
        dbName,
      );

      if (!valueColumn) {
        await runQuery(`ALTER TABLE levels ADD COLUMN value INTEGER`, [], dbName);
      }

      const canonicalLevels: [string, number][] = [
        ['UNKNOWN', 0],
        ['ABSOLUTE BEGINNER', 10],
        ['EASY BEGINNER', 20],
        ['BEGINNER', 30],
        ['HIGH BEGINNER', 40],
        ['LOW IMPROVER', 50],
        ['EASY IMPROVER', 60],
        ['IMPROVER', 70],
        ['HIGH IMPROVER', 80],
        ['LOW INTERMEDIATE', 90],
        ['EASY INTERMEDIATE', 100],
        ['INTERMEDIATE', 110],
        ['HIGH INTERMEDIATE', 120],
        ['LOW ADVANCED', 130],
        ['EASY ADVANCED', 140],
        ['ADVANCED', 150],
        ['HIGH ADVANCED', 160],
      ];

      await runSequential(canonicalLevels, async ([name, value]) => {
        const existing = await getQuery<IdRow>(
          `SELECT id FROM levels WHERE UPPER(name) = UPPER(?) ORDER BY id ASC LIMIT 1`,
          [name],
          dbName,
        );

        if (existing) {
          await runQuery(
            `UPDATE levels SET name = ?, value = ? WHERE id = ?`,
            [name, value, existing.id],
            dbName,
          );
        } else {
          await runQuery(`INSERT INTO levels (name, value) VALUES (?, ?)`, [name, value], dbName);
        }
      });
    },
  },
  {
    id: '006_add_step_figure_hierarchy',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS step_figure_components (
          parent_step_figure_id INTEGER NOT NULL,
          child_step_figure_id INTEGER NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (parent_step_figure_id, child_step_figure_id),
          FOREIGN KEY (parent_step_figure_id) REFERENCES step_figures(id) ON DELETE CASCADE,
          FOREIGN KEY (child_step_figure_id) REFERENCES step_figures(id) ON DELETE CASCADE,
          CHECK (parent_step_figure_id != child_step_figure_id)
        )`,
        [],
        dbName,
      );
    },
  },
  {
    id: '007_move_saved_filters_to_personal_data',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.saved_filter_configurations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          filters_json TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        [],
        dbName,
      );

      const legacyTable = await getQuery<NamedRow>(
        `SELECT name FROM main.sqlite_master WHERE type = 'table' AND name = 'saved_filter_configurations'`,
        [],
        dbName,
      );

      if (legacyTable) {
        await runQuery(
          `INSERT OR IGNORE INTO personal_data.saved_filter_configurations (id, name, filters_json, created_at, updated_at)
           SELECT id, name, filters_json, created_at, updated_at FROM main.saved_filter_configurations`,
          [],
          dbName,
        );

        await runQuery(`DROP TABLE main.saved_filter_configurations`, [], dbName);
      }
    },
  },
  {
    id: '008_add_choreography_ratings',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.choreography_ratings (
          choreography_id INTEGER PRIMARY KEY,
          rating INTEGER NOT NULL CHECK (rating >= 0 AND rating <= 5)
        )`,
        [],
        dbName,
      );
    },
  },
  {
    id: '009_add_song_and_artist_columns',
    up: async () => {
      await runQuery(`ALTER TABLE choreographies ADD COLUMN song TEXT`, [], dbName);
      await runQuery(`ALTER TABLE choreographies ADD COLUMN artist TEXT`, [], dbName);
    },
  },
  {
    id: '010_create_countries_table',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS countries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          iso_2_code TEXT NOT NULL UNIQUE,
          iso_3_code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL UNIQUE
        )`,
        [],
        dbName,
      );

      // Populate with ISO country data
      const countriesData: [string, string, string][] = [
        ['AD', 'AND', 'Andorra'],
        ['AE', 'ARE', 'United Arab Emirates'],
        ['AF', 'AFG', 'Afghanistan'],
        ['AG', 'ATG', 'Antigua and Barbuda'],
        ['AI', 'AIA', 'Anguilla'],
        ['AL', 'ALB', 'Albania'],
        ['AM', 'ARM', 'Armenia'],
        ['AO', 'AGO', 'Angola'],
        ['AQ', 'ATA', 'Antarctica'],
        ['AR', 'ARG', 'Argentina'],
        ['AS', 'ASM', 'American Samoa'],
        ['AT', 'AUT', 'Austria'],
        ['AU', 'AUS', 'Australia'],
        ['AW', 'ABW', 'Aruba'],
        ['AX', 'ALA', 'Åland Islands'],
        ['AZ', 'AZE', 'Azerbaijan'],
        ['BA', 'BIH', 'Bosnia and Herzegovina'],
        ['BB', 'BRB', 'Barbados'],
        ['BD', 'BGD', 'Bangladesh'],
        ['BE', 'BEL', 'Belgium'],
        ['BF', 'BFA', 'Burkina Faso'],
        ['BG', 'BGR', 'Bulgaria'],
        ['BH', 'BHR', 'Bahrain'],
        ['BI', 'BDI', 'Burundi'],
        ['BJ', 'BEN', 'Benin'],
        ['BL', 'BLM', 'Saint Barthélemy'],
        ['BM', 'BMU', 'Bermuda'],
        ['BN', 'BRN', 'Brunei'],
        ['BO', 'BOL', 'Bolivia'],
        ['BQ', 'BES', 'Bonaire, Sint Eustatius and Saba'],
        ['BR', 'BRA', 'Brazil'],
        ['BS', 'BHS', 'Bahamas'],
        ['BT', 'BTN', 'Bhutan'],
        ['BV', 'BVT', 'Bouvet Island'],
        ['BW', 'BWA', 'Botswana'],
        ['BY', 'BLR', 'Belarus'],
        ['BZ', 'BLZ', 'Belize'],
        ['CA', 'CAN', 'Canada'],
        ['CC', 'CCK', 'Cocos (Keeling) Islands'],
        ['CD', 'COD', 'Congo (Democratic Republic)'],
        ['CF', 'CAF', 'Central African Republic'],
        ['CG', 'COG', 'Congo'],
        ['CH', 'CHE', 'Switzerland'],
        ['CI', 'CIV', "Côte d'Ivoire"],
        ['CK', 'COK', 'Cook Islands'],
        ['CL', 'CHL', 'Chile'],
        ['CM', 'CMR', 'Cameroon'],
        ['CN', 'CHN', 'China'],
        ['CO', 'COL', 'Colombia'],
        ['CR', 'CRI', 'Costa Rica'],
        ['CU', 'CUB', 'Cuba'],
        ['CV', 'CPV', 'Cabo Verde'],
        ['CW', 'CUW', 'Curaçao'],
        ['CX', 'CXR', 'Christmas Island'],
        ['CY', 'CYP', 'Cyprus'],
        ['CZ', 'CZE', 'Czechia'],
        ['DE', 'DEU', 'Germany'],
        ['DJ', 'DJI', 'Djibouti'],
        ['DK', 'DNK', 'Denmark'],
        ['DM', 'DMA', 'Dominica'],
        ['DO', 'DOM', 'Dominican Republic'],
        ['DZ', 'DZA', 'Algeria'],
        ['EC', 'ECU', 'Ecuador'],
        ['EE', 'EST', 'Estonia'],
        ['EG', 'EGY', 'Egypt'],
        ['EH', 'ESH', 'Western Sahara'],
        ['ER', 'ERI', 'Eritrea'],
        ['ES', 'ESP', 'Spain'],
        ['ET', 'ETH', 'Ethiopia'],
        ['FI', 'FIN', 'Finland'],
        ['FJ', 'FJI', 'Fiji'],
        ['FK', 'FLK', 'Falkland Islands'],
        ['FM', 'FSM', 'Micronesia'],
        ['FO', 'FRO', 'Faroe Islands'],
        ['FR', 'FRA', 'France'],
        ['GA', 'GAB', 'Gabon'],
        ['GB', 'GBR', 'United Kingdom'],
        ['GD', 'GRD', 'Grenada'],
        ['GE', 'GEO', 'Georgia'],
        ['GF', 'GUF', 'French Guiana'],
        ['GG', 'GGY', 'Guernsey'],
        ['GH', 'GHA', 'Ghana'],
        ['GI', 'GIB', 'Gibraltar'],
        ['GL', 'GRL', 'Greenland'],
        ['GM', 'GMB', 'Gambia'],
        ['GN', 'GIN', 'Guinea'],
        ['GP', 'GLP', 'Guadeloupe'],
        ['GQ', 'GNQ', 'Equatorial Guinea'],
        ['GR', 'GRC', 'Greece'],
        ['GS', 'SGS', 'South Georgia and the South Sandwich Islands'],
        ['GT', 'GTM', 'Guatemala'],
        ['GU', 'GUM', 'Guam'],
        ['GW', 'GNB', 'Guinea-Bissau'],
        ['GY', 'GUY', 'Guyana'],
        ['HK', 'HKG', 'Hong Kong'],
        ['HM', 'HMD', 'Heard Island and McDonald Islands'],
        ['HN', 'HND', 'Honduras'],
        ['HR', 'HRV', 'Croatia'],
        ['HT', 'HTI', 'Haiti'],
        ['HU', 'HUN', 'Hungary'],
        ['ID', 'IDN', 'Indonesia'],
        ['IE', 'IRL', 'Ireland'],
        ['IL', 'ISR', 'Israel'],
        ['IM', 'IMN', 'Isle of Man'],
        ['IN', 'IND', 'India'],
        ['IO', 'IOT', 'British Indian Ocean Territory'],
        ['IQ', 'IRQ', 'Iraq'],
        ['IR', 'IRN', 'Iran'],
        ['IS', 'ISL', 'Iceland'],
        ['IT', 'ITA', 'Italy'],
        ['JE', 'JEY', 'Jersey'],
        ['JM', 'JAM', 'Jamaica'],
        ['JO', 'JOR', 'Jordan'],
        ['JP', 'JPN', 'Japan'],
        ['KE', 'KEN', 'Kenya'],
        ['KG', 'KGZ', 'Kyrgyzstan'],
        ['KH', 'KHM', 'Cambodia'],
        ['KI', 'KIR', 'Kiribati'],
        ['KM', 'COM', 'Comoros'],
        ['KN', 'KNA', 'Saint Kitts and Nevis'],
        ['KP', 'PRK', 'Korea (North)'],
        ['KR', 'KOR', 'Korea (South)'],
        ['KW', 'KWT', 'Kuwait'],
        ['KY', 'CYM', 'Cayman Islands'],
        ['KZ', 'KAZ', 'Kazakhstan'],
        ['LA', 'LAO', 'Laos'],
        ['LB', 'LBN', 'Lebanon'],
        ['LC', 'LCA', 'Saint Lucia'],
        ['LI', 'LIE', 'Liechtenstein'],
        ['LK', 'LKA', 'Sri Lanka'],
        ['LR', 'LBR', 'Liberia'],
        ['LS', 'LSO', 'Lesotho'],
        ['LT', 'LTU', 'Lithuania'],
        ['LU', 'LUX', 'Luxembourg'],
        ['LV', 'LVA', 'Latvia'],
        ['LY', 'LBY', 'Libya'],
        ['MA', 'MAR', 'Morocco'],
        ['MC', 'MCO', 'Monaco'],
        ['MD', 'MDA', 'Moldova'],
        ['ME', 'MNE', 'Montenegro'],
        ['MF', 'MAF', 'Saint Martin'],
        ['MG', 'MDG', 'Madagascar'],
        ['MH', 'MHL', 'Marshall Islands'],
        ['MK', 'MKD', 'Macedonia'],
        ['ML', 'MLI', 'Mali'],
        ['MM', 'MMR', 'Myanmar'],
        ['MN', 'MNG', 'Mongolia'],
        ['MO', 'MAC', 'Macao'],
        ['MP', 'MNP', 'Northern Mariana Islands'],
        ['MQ', 'MTQ', 'Martinique'],
        ['MR', 'MRT', 'Mauritania'],
        ['MS', 'MSR', 'Montserrat'],
        ['MT', 'MLT', 'Malta'],
        ['MU', 'MUS', 'Mauritius'],
        ['MV', 'MDV', 'Maldives'],
        ['MW', 'MWI', 'Malawi'],
        ['MX', 'MEX', 'Mexico'],
        ['MY', 'MYS', 'Malaysia'],
        ['MZ', 'MOZ', 'Mozambique'],
        ['NA', 'NAM', 'Namibia'],
        ['NC', 'NCL', 'New Caledonia'],
        ['NE', 'NER', 'Niger'],
        ['NF', 'NFK', 'Norfolk Island'],
        ['NG', 'NGA', 'Nigeria'],
        ['NI', 'NIC', 'Nicaragua'],
        ['NL', 'NLD', 'Netherlands'],
        ['NO', 'NOR', 'Norway'],
        ['NP', 'NPL', 'Nepal'],
        ['NR', 'NRU', 'Nauru'],
        ['NU', 'NIU', 'Niue'],
        ['NZ', 'NZL', 'New Zealand'],
        ['OM', 'OMN', 'Oman'],
        ['PA', 'PAN', 'Panama'],
        ['PE', 'PER', 'Peru'],
        ['PF', 'PYF', 'French Polynesia'],
        ['PG', 'PNG', 'Papua New Guinea'],
        ['PH', 'PHL', 'Philippines'],
        ['PK', 'PAK', 'Pakistan'],
        ['PL', 'POL', 'Poland'],
        ['PM', 'SPM', 'Saint Pierre and Miquelon'],
        ['PN', 'PCN', 'Pitcairn'],
        ['PR', 'PRI', 'Puerto Rico'],
        ['PS', 'PSE', 'Palestine'],
        ['PT', 'PRT', 'Portugal'],
        ['PW', 'PLW', 'Palau'],
        ['PY', 'PRY', 'Paraguay'],
        ['QA', 'QAT', 'Qatar'],
        ['RE', 'REU', 'Réunion'],
        ['RO', 'ROU', 'Romania'],
        ['RS', 'SRB', 'Serbia'],
        ['RU', 'RUS', 'Russia'],
        ['RW', 'RWA', 'Rwanda'],
        ['SA', 'SAU', 'Saudi Arabia'],
        ['SB', 'SLB', 'Solomon Islands'],
        ['SC', 'SYC', 'Seychelles'],
        ['SD', 'SDN', 'Sudan'],
        ['SE', 'SWE', 'Sweden'],
        ['SG', 'SGP', 'Singapore'],
        ['SH', 'SHN', 'Saint Helena'],
        ['SI', 'SVN', 'Slovenia'],
        ['SJ', 'SJM', 'Svalbard and Jan Mayen'],
        ['SK', 'SVK', 'Slovakia'],
        ['SL', 'SLE', 'Sierra Leone'],
        ['SM', 'SMR', 'San Marino'],
        ['SN', 'SEN', 'Senegal'],
        ['SO', 'SOM', 'Somalia'],
        ['SR', 'SUR', 'Suriname'],
        ['SS', 'SSD', 'South Sudan'],
        ['ST', 'STP', 'São Tomé and Príncipe'],
        ['SV', 'SLV', 'El Salvador'],
        ['SX', 'SXM', 'Sint Maarten'],
        ['SY', 'SYR', 'Syria'],
        ['SZ', 'SWZ', 'Eswatini'],
        ['TC', 'TCA', 'Turks and Caicos Islands'],
        ['TD', 'TCD', 'Chad'],
        ['TF', 'ATF', 'French Southern Territories'],
        ['TG', 'TGO', 'Togo'],
        ['TH', 'THA', 'Thailand'],
        ['TJ', 'TJK', 'Tajikistan'],
        ['TK', 'TKL', 'Tokelau'],
        ['TL', 'TLS', 'Timor-Leste'],
        ['TM', 'TKM', 'Turkmenistan'],
        ['TN', 'TUN', 'Tunisia'],
        ['TO', 'TON', 'Tonga'],
        ['TR', 'TUR', 'Turkey'],
        ['TT', 'TTO', 'Trinidad and Tobago'],
        ['TV', 'TUV', 'Tuvalu'],
        ['TW', 'TWN', 'Taiwan'],
        ['TZ', 'TZA', 'Tanzania'],
        ['UA', 'UKR', 'Ukraine'],
        ['UG', 'UGA', 'Uganda'],
        ['UM', 'UMI', 'United States Minor Outlying Islands'],
        ['US', 'USA', 'United States'],
        ['UY', 'URY', 'Uruguay'],
        ['UZ', 'UZB', 'Uzbekistan'],
        ['VA', 'VAT', 'Vatican City'],
        ['VC', 'VCT', 'Saint Vincent and the Grenadines'],
        ['VE', 'VEN', 'Venezuela'],
        ['VG', 'VGB', 'Virgin Islands (British)'],
        ['VI', 'VIR', 'Virgin Islands (U.S.)'],
        ['VN', 'VNM', 'Vietnam'],
        ['VU', 'VUT', 'Vanuatu'],
        ['WF', 'WLF', 'Wallis and Futuna'],
        ['WS', 'WSM', 'Samoa'],
        ['YE', 'YEM', 'Yemen'],
        ['YT', 'MYT', 'Mayotte'],
        ['ZA', 'ZAF', 'South Africa'],
        ['ZM', 'ZMB', 'Zambia'],
        ['ZW', 'ZWE', 'Zimbabwe'],
      ];

      await runSequential(countriesData, async ([iso2, iso3, name]) => {
        await runQuery(
          `INSERT OR IGNORE INTO countries (iso_2_code, iso_3_code, name) VALUES (?, ?, ?)`,
          [iso2, iso3, name],
          dbName,
        );
      });
    },
  },
  {
    id: '011_create_country_code_aliases_table',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS country_code_aliases (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          alias TEXT NOT NULL UNIQUE,
          country_id INTEGER NOT NULL REFERENCES countries(id)
        )`,
        [],
        dbName,
      );

      // Common informal abbreviations used in the line dance community
      // that differ from the official ISO 3166-1 alpha-3 codes
      const aliases: [string, string][] = [
        ['IRE', 'IE'], // Ireland (official ISO 3-char: IRL)
        ['UK', 'GB'], // United Kingdom (official ISO 2-char: GB)
        ['ENG', 'GB'], // England (part of GB, no separate ISO code)
        ['SCO', 'GB'], // Scotland (part of GB, no separate ISO code)
        ['WAL', 'GB'], // Wales (part of GB, no separate ISO code) – 3-char variant
        ['WLS', 'GB'], // Wales (part of GB, no separate ISO code) – alt abbreviation
        ['INA', 'ID'], // Indonesia (official ISO 2-char: ID)
        ['BUL', 'BG'], // Bulgaria (official ISO 2-char: BG)
      ];

      await runSequential(aliases, async ([alias, iso2]) => {
        await runQuery(
          `INSERT OR IGNORE INTO country_code_aliases (alias, country_id)
           SELECT ?, id FROM countries WHERE iso_2_code = ?`,
          [alias, iso2],
          dbName,
        );
      });
    },
  },
  {
    id: '012_add_missing_country_code_aliases',
    up: async () => {
      const aliases: [string, string][] = [
        ['UK', 'GB'], // United Kingdom (official ISO 2-char: GB)
        ['WLS', 'GB'], // Wales – alt abbreviation
        ['INA', 'ID'], // Indonesia (official ISO 2-char: ID)
        ['BUL', 'BG'], // Bulgaria (official ISO 2-char: BG)
      ];

      await runSequential(aliases, async ([alias, iso2]) => {
        await runQuery(
          `INSERT OR IGNORE INTO country_code_aliases (alias, country_id)
           SELECT ?, id FROM countries WHERE iso_2_code = ?`,
          [alias, iso2],
          dbName,
        );
      });
    },
  },
  {
    id: '013_add_choreography_information',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS choreography_info_categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL COLLATE NOCASE UNIQUE,
          is_seeded INTEGER NOT NULL DEFAULT 0 CHECK (is_seeded IN (0, 1))
        )`,
        [],
        dbName,
      );

      await runQuery(
        `CREATE TABLE IF NOT EXISTS choreography_information (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          choreography_id INTEGER NOT NULL REFERENCES choreographies(id) ON DELETE CASCADE,
          category_id INTEGER NOT NULL REFERENCES choreography_info_categories(id),
          description TEXT NOT NULL
        )`,
        [],
        dbName,
      );

      const categories = ['Restart', 'Tag', 'Ending', 'Intro', 'Sequence', 'Styling'];
      await runSequential(categories, async (name) => {
        await runQuery(
          `INSERT OR IGNORE INTO choreography_info_categories (name, is_seeded) VALUES (?, 1)`,
          [name],
          dbName,
        );
      });

      await runQuery(
        `INSERT INTO choreography_information (choreography_id, category_id, description)
         SELECT c.id, category.id, c.restart_information
         FROM choreographies c
         JOIN choreography_info_categories category ON category.name = 'Restart'
         WHERE TRIM(COALESCE(c.restart_information, '')) <> ''`,
        [],
        dbName,
      );

      await runQuery(
        `INSERT INTO choreography_information (choreography_id, category_id, description)
         SELECT c.id, category.id, c.tag_information
         FROM choreographies c
         JOIN choreography_info_categories category
           ON category.name = CASE
             WHEN LOWER(TRIM(c.tag_information)) LIKE 'sequence%' THEN 'Sequence'
             ELSE 'Tag'
           END
         WHERE TRIM(COALESCE(c.tag_information, '')) <> ''`,
        [],
        dbName,
      );
    },
  },
  {
    id: '014_drop_legacy_choreography_information_columns',
    up: async () => {
      const legacyColumns = ['tag_information', 'restart_information'];
      await runSequential(legacyColumns, async (column) => {
        const exists = await getQuery<NamedRow>(
          `SELECT name FROM pragma_table_info('choreographies') WHERE name = ?`,
          [column],
          dbName,
        );
        if (exists) {
          await runQuery(`ALTER TABLE choreographies DROP COLUMN ${column}`, [], dbName);
        }
      });
    },
  },
  {
    id: '015_add_choreography_personal_levels',
    up: async () => {
      // No cross-database foreign keys: orphans are removed by the choreography write flow.
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.choreography_personal_levels (
          choreography_id INTEGER PRIMARY KEY,
          level_id INTEGER NOT NULL
        )`,
        [],
        dbName,
      );
    },
  },
  {
    id: '016_create_choreography_songs',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS choreography_songs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          choreography_id INTEGER NOT NULL REFERENCES choreographies(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          artist TEXT,
          youtube_url TEXT,
          spotify_url TEXT,
          note TEXT,
          position INTEGER NOT NULL DEFAULT 0
        )`,
        [],
        dbName,
      );
      await runQuery(
        'CREATE INDEX IF NOT EXISTS choreography_songs_choreography ON choreography_songs (choreography_id)',
        [],
        dbName,
      );
      // No cross-database foreign key: orphans are removed by the choreography write flow.
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.choreography_favorite_songs (
          choreography_id INTEGER PRIMARY KEY,
          song_id INTEGER NOT NULL
        )`,
        [],
        dbName,
      );

      const legacyColumns = await allQuery<NamedRow>(
        `SELECT name FROM pragma_table_info('choreographies') WHERE name IN ('song', 'artist')`,
        [],
        dbName,
      );
      if (legacyColumns.length !== 2) return;

      // Without a song title the artist becomes the title, so no information is lost.
      await runQuery(
        `INSERT INTO choreography_songs (choreography_id, title, artist)
         SELECT id,
           COALESCE(NULLIF(TRIM(song), ''), TRIM(artist)),
           CASE WHEN TRIM(COALESCE(song, '')) = '' THEN NULL ELSE NULLIF(TRIM(artist), '') END
         FROM choreographies
         WHERE TRIM(COALESCE(song, '')) <> '' OR TRIM(COALESCE(artist, '')) <> ''`,
        [],
        dbName,
      );
      await runSequential(['song', 'artist'], async (column) => {
        await runQuery(`ALTER TABLE choreographies DROP COLUMN ${column}`, [], dbName);
      });
    },
  },
  {
    id: '017_add_song_music_metadata',
    up: async () => {
      await runQuery(
        `CREATE TABLE IF NOT EXISTS genres (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL COLLATE NOCASE UNIQUE
        )`,
        [],
        dbName,
      );
      const existing = await allQuery<NamedRow>(
        `SELECT name FROM pragma_table_info('choreography_songs')`,
        [],
        dbName,
      );
      const columns: [string, string][] = [
        ['bpm', 'INTEGER'],
        ['length_seconds', 'INTEGER'],
        ['genre_id', 'INTEGER REFERENCES genres(id)'],
      ];
      await runSequential(columns, async ([column, definition]) => {
        if (existing.some((row) => row.name === column)) return;
        await runQuery(
          `ALTER TABLE choreography_songs ADD COLUMN ${column} ${definition}`,
          [],
          dbName,
        );
      });
      await runQuery(
        'CREATE INDEX IF NOT EXISTS choreography_songs_genre ON choreography_songs (genre_id)',
        [],
        dbName,
      );
    },
  },
  {
    id: '018_add_choreography_learning_status',
    up: async () => {
      // No cross-database foreign key: orphans are removed by the choreography write flow.
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.choreography_learning_status (
          choreography_id INTEGER PRIMARY KEY,
          status TEXT NOT NULL CHECK (status IN ('wishlist', 'learned')),
          status_date TEXT
        )`,
        [],
        dbName,
      );

      // The former hashtags have no timestamp, so migrated entries get no date. A dance with both
      // tags counts as learned, hence 'learned' is inserted first.
      const legacyTags: [string, string][] = [
        ['learned', 'gelernt'],
        ['wishlist', 'will lernen'],
      ];
      await runSequential(legacyTags, async ([status, tagName]) => {
        await runQuery(
          `INSERT OR IGNORE INTO personal_data.choreography_learning_status (choreography_id, status)
           SELECT DISTINCT ct.choreography_id, ?
           FROM personal_data.choreography_tags ct
           JOIN personal_data.tags t ON t.id = ct.tag_id
           WHERE LOWER(TRIM(t.name)) = ?
             AND ct.choreography_id IN (SELECT id FROM choreographies)`,
          [status, tagName],
          dbName,
        );
      });

      const legacyTagNames = legacyTags.map(([, tagName]) => tagName);
      const placeholders = legacyTagNames.map(() => '?').join(', ');
      await runQuery(
        `DELETE FROM personal_data.choreography_tags
         WHERE tag_id IN (
           SELECT id FROM personal_data.tags WHERE LOWER(TRIM(name)) IN (${placeholders})
         )`,
        legacyTagNames,
        dbName,
      );
      await runQuery(
        `DELETE FROM personal_data.tags WHERE LOWER(TRIM(name)) IN (${placeholders})`,
        legacyTagNames,
        dbName,
      );
    },
  },
  {
    id: '019_add_choreography_practice_log',
    up: async () => {
      // No cross-database foreign key: orphans are removed by the choreography write flow.
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.choreography_practice_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          choreography_id INTEGER NOT NULL,
          practiced_on TEXT NOT NULL,
          confidence TEXT NOT NULL DEFAULT 'sure' CHECK (confidence IN ('sure', 'unsure')),
          song_id INTEGER,
          note TEXT
        )`,
        [],
        dbName,
      );
      await runQuery(
        `CREATE INDEX IF NOT EXISTS personal_data.choreography_practice_log_dance
         ON choreography_practice_log (choreography_id, practiced_on)`,
        [],
        dbName,
      );
    },
  },
  {
    id: '020_add_practice_log_step',
    up: async () => {
      // An entry with a step puts the dance on that interval step instead of recording a practice.
      await runQuery(
        'ALTER TABLE personal_data.choreography_practice_log ADD COLUMN step INTEGER',
        [],
        dbName,
      );
      await runQuery(
        'ALTER TABLE personal_data.choreography_practice_log ADD COLUMN due_on TEXT',
        [],
        dbName,
      );
    },
  },
  {
    id: '021_drop_practice_log_due_on',
    up: async () => {
      // The due date of a step is calculated when it is read, so it follows the level of the dance.
      await runQuery(
        'ALTER TABLE personal_data.choreography_practice_log DROP COLUMN due_on',
        [],
        dbName,
      );
    },
  },
  {
    id: '022_merge_hip_sway_and_hip_bump',
    up: async () => {
      const figures = await allQuery<IdRow & NamedRow>(
        `SELECT id, name FROM step_figures
         WHERE LOWER(TRIM(name)) IN (?, ?, ?)
         ORDER BY CASE WHEN LOWER(TRIM(name)) = ? THEN 0 ELSE 1 END, id`,
        ['hip sway', 'hip bump', 'hip sway/hip bump', 'hip sway/hip bump'],
        dbName,
      );
      if (figures.length === 0) return;

      const keeperId = figures[0].id;
      const figureIds = figures.map((figure) => figure.id);
      const duplicateIds = figureIds.filter((id) => id !== keeperId);
      const figurePlaceholders = figureIds.map(() => '?').join(', ');

      await runQuery(
        `INSERT OR IGNORE INTO choreography_step_figures (choreography_id, step_figure_id)
         SELECT choreography_id, ?
         FROM choreography_step_figures
         WHERE step_figure_id IN (${figurePlaceholders})`,
        [keeperId, ...figureIds],
        dbName,
      );
      await runQuery(
        `INSERT OR IGNORE INTO step_figure_components
           (parent_step_figure_id, child_step_figure_id, sort_order)
         SELECT
           CASE WHEN parent_step_figure_id IN (${figurePlaceholders}) THEN ? ELSE parent_step_figure_id END,
           CASE WHEN child_step_figure_id IN (${figurePlaceholders}) THEN ? ELSE child_step_figure_id END,
           sort_order
         FROM step_figure_components
         WHERE (parent_step_figure_id IN (${figurePlaceholders})
             OR child_step_figure_id IN (${figurePlaceholders}))
           AND CASE WHEN parent_step_figure_id IN (${figurePlaceholders}) THEN ? ELSE parent_step_figure_id END
             != CASE WHEN child_step_figure_id IN (${figurePlaceholders}) THEN ? ELSE child_step_figure_id END`,
        [
          ...figureIds,
          keeperId,
          ...figureIds,
          keeperId,
          ...figureIds,
          ...figureIds,
          ...figureIds,
          keeperId,
          ...figureIds,
          keeperId,
        ],
        dbName,
      );

      if (duplicateIds.length > 0) {
        const duplicatePlaceholders = duplicateIds.map(() => '?').join(', ');
        await runQuery(
          `DELETE FROM choreography_step_figures
           WHERE step_figure_id IN (${duplicatePlaceholders})`,
          duplicateIds,
          dbName,
        );
        await runQuery(
          `DELETE FROM step_figure_components
           WHERE parent_step_figure_id IN (${duplicatePlaceholders})
              OR child_step_figure_id IN (${duplicatePlaceholders})`,
          [...duplicateIds, ...duplicateIds],
          dbName,
        );
        await runQuery(
          `DELETE FROM step_figures WHERE id IN (${duplicatePlaceholders})`,
          duplicateIds,
          dbName,
        );
      }

      await runQuery(
        'UPDATE step_figures SET name = ? WHERE id = ?',
        ['Hip Sway/Hip Bump', keeperId],
        dbName,
      );
    },
  },
  {
    id: '023_add_practice_settings',
    up: async () => {
      // A single row; the level is kept as a value so it survives renamed or re-created levels.
      await runQuery(
        `CREATE TABLE IF NOT EXISTS personal_data.practice_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          min_level_value INTEGER NOT NULL DEFAULT 0
        )`,
        [],
        dbName,
      );
    },
  },
  {
    id: '024_add_forgotten_practice_confidence',
    up: async () => {
      await runQuery(
        'ALTER TABLE personal_data.choreography_practice_log RENAME TO choreography_practice_log_old',
        [],
        dbName,
      );
      await runQuery(
        `CREATE TABLE personal_data.choreography_practice_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          choreography_id INTEGER NOT NULL,
          practiced_on TEXT NOT NULL,
          confidence TEXT NOT NULL DEFAULT 'sure' CHECK (confidence IN ('sure', 'unsure', 'forgotten')),
          song_id INTEGER,
          note TEXT,
          step INTEGER
        )`,
        [],
        dbName,
      );
      await runQuery(
        `INSERT INTO personal_data.choreography_practice_log
           (id, choreography_id, practiced_on, confidence, song_id, note, step)
         SELECT id, choreography_id, practiced_on,
                CASE WHEN confidence = 'unsure' THEN 'forgotten' ELSE confidence END,
                song_id, note, step
         FROM personal_data.choreography_practice_log_old`,
        [],
        dbName,
      );
      await runQuery(
        `UPDATE personal_data.sqlite_sequence
         SET seq = MAX(seq, COALESCE((SELECT seq FROM personal_data.sqlite_sequence
                                      WHERE name = 'choreography_practice_log_old'), 0))
         WHERE name = 'choreography_practice_log'`,
        [],
        dbName,
      );
      await runQuery(
        `INSERT INTO personal_data.sqlite_sequence (name, seq)
         SELECT 'choreography_practice_log', seq FROM personal_data.sqlite_sequence
         WHERE name = 'choreography_practice_log_old'
           AND NOT EXISTS (SELECT 1 FROM personal_data.sqlite_sequence
                           WHERE name = 'choreography_practice_log')`,
        [],
        dbName,
      );
      await runQuery('DROP TABLE personal_data.choreography_practice_log_old', [], dbName);
      await runQuery(
        `CREATE INDEX personal_data.choreography_practice_log_dance
         ON choreography_practice_log (choreography_id, practiced_on)`,
        [],
        dbName,
      );
    },
  },
  {
    id: '025_add_song_ai_music_flag',
    up: async () => {
      const existing = await allQuery<NamedRow>(
        `SELECT name FROM pragma_table_info('choreography_songs')`,
        [],
        dbName,
      );
      if (!existing.some((row) => row.name === 'is_ai_music')) {
        await runQuery(
          `ALTER TABLE choreography_songs
           ADD COLUMN is_ai_music INTEGER NOT NULL DEFAULT 0 CHECK (is_ai_music IN (0, 1))`,
          [],
          dbName,
        );
      }

      // The former hashtag cannot be assigned to a song when a dance has none or several, so
      // those dances keep it. Dances with exactly one song move it to the song's flag.
      const oneSongWithTag = `
        SELECT ct.choreography_id
        FROM personal_data.choreography_tags ct
        JOIN personal_data.tags t ON t.id = ct.tag_id
        WHERE LOWER(TRIM(t.name)) = 'ai musik'
          AND (SELECT COUNT(*) FROM choreography_songs s
               WHERE s.choreography_id = ct.choreography_id) = 1`;
      await runQuery(
        `UPDATE choreography_songs SET is_ai_music = 1
         WHERE choreography_id IN (${oneSongWithTag})`,
        [],
        dbName,
      );
      await runQuery(
        `DELETE FROM personal_data.choreography_tags
         WHERE tag_id IN (SELECT id FROM personal_data.tags WHERE LOWER(TRIM(name)) = 'ai musik')
           AND choreography_id IN (
             SELECT choreography_id FROM choreography_songs
             GROUP BY choreography_id HAVING COUNT(*) = 1
           )`,
        [],
        dbName,
      );
      await runQuery(
        `DELETE FROM personal_data.tags
         WHERE LOWER(TRIM(name)) = 'ai musik'
           AND id NOT IN (SELECT tag_id FROM personal_data.choreography_tags)`,
        [],
        dbName,
      );
    },
  },
  {
    id: '026_add_copperknob_integration',
    up: async () => {
      await runQuery(
        'ALTER TABLE choreographies ADD COLUMN copperknob_source_url TEXT',
        [],
        dbName,
      );
      await runQuery('ALTER TABLE choreographies ADD COLUMN copperknob_ref TEXT', [], dbName);
      const dances = await allQuery<{ id: number; step_sheet_link: string | null }>(
        'SELECT id, step_sheet_link FROM choreographies WHERE step_sheet_link IS NOT NULL',
        [],
        dbName,
      );
      await runSequential(dances, async (dance) => {
        const ref = stepSheetRefFromText(dance.step_sheet_link);
        if (ref) {
          await runQuery('UPDATE choreographies SET copperknob_ref = ? WHERE id = ?', [
            ref,
            dance.id,
          ]);
        }
      });
      await runQuery(
        'CREATE TABLE copperknob_requests (requested_at INTEGER NOT NULL)',
        [],
        dbName,
      );
    },
  },
];

export async function runChoreographyMigrations(): Promise<void> {
  await ensureMigrationTable();

  await runSequential(migrations, async (migration) => {
    const alreadyApplied = await hasMigration(migration.id);
    if (alreadyApplied) {
      return;
    }

    const applied = await withTransaction(dbName, async () => {
      if (await hasMigration(migration.id)) return false;
      await migration.up();
      await runQuery(`INSERT INTO schema_migrations (id) VALUES (?)`, [migration.id], dbName);
      return true;
    });
    if (applied) console.log(`Applied migration: ${migration.id}`);
  });
}
