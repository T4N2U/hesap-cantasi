# Hesap Çantası

Source of [hesapcantasi.com](https://hesapcantasi.com): free Turkish calculators for salary, severance, tax, rent, loans and pensions. Every calculation runs in the visitor's browser; nothing is stored.

## For AI assistants and developers

- **MCP server (Streamable HTTP):** `https://hesapcantasi.com/mcp`. It's listed in the official MCP Registry as `com.hesapcantasi/hesap-cantasi`.
- **REST API:** `https://hesapcantasi.com/api/v1/` ([OpenAPI](https://hesapcantasi.com/openapi.json))
- **Docs:** [hesapcantasi.com/yapay-zeka/](https://hesapcantasi.com/yapay-zeka/) and [llms.txt](https://hesapcantasi.com/llms.txt)

The API and MCP server are read-only, need no key, and accept only validated inputs.

## Accuracy

Rates and limits come from official sources (Resmî Gazete, GİB, SGK, TÜİK, TCMB) or from at least two independent reliable sources. Formulas are tested against published worked examples. Figures that aren't official yet are shown as legal ranges or labelled scenarios, never as guesses.

Results are for information only and aren't tax, legal or financial advice.

## Build

Node 18+: `npm test`, then `npm run build` (output in `dist/`).

## Contact

iletisim@hesapcantasi.com
