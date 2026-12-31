import "../../../styles/CopperKnobSourceFlag.css";

import React from "react";

import logo from "../../../assets/copperknob-logo.webp";
import { ExternalLink } from "../../../shared/ui";

export const CopperKnobSourceFlag: React.FC<{ href: string }> = ({ href }) => (
  <ExternalLink
    href={href}
    className="copperknob-source-flag"
    aria-label="Data from CopperKnob"
    title="Data from CopperKnob"
    onClick={(event) => event.stopPropagation()}
  >
    <img src={logo} alt="" />
  </ExternalLink>
);
