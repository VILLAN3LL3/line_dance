import { httpClient } from "../../shared/http/httpClient";

const api = httpClient;

export async function checkUrl(
  url: string,
): Promise<{ ok: boolean | null; status: number | null; reason?: string }> {
  const response = await api.get("/url-check", { params: { url } });
  return response.data;
}
