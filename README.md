# Intermittor MCP Server (Intermittents du Spectacle — Annexes 8 & 10)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-nolocome-glitch-intermittor-mcp-ebed4fc0/badge.svg)](https://www.tensorblock.co/mcp/servers/github-nolocome-glitch-intermittor-mcp-ebed4fc0)

Official Model Context Protocol (MCP) remote server documentation and configuration for **[Intermittor](https://intermittor.fr/)** — French *intermittent du spectacle* 507-hour tracker, AEM PDF importer, CDDU timesheet builder, and France Travail ARE simulator.

## Remote MCP Endpoint

- **Canonical Streamable HTTP MCP URL**: `https://mcp.intermittor.fr/mcp`
- **REST API v1 Base URL**: `https://mcp.intermittor.fr/v1`
- **OAuth Protected Resource Metadata (RFC 9728)**: `https://intermittor.fr/.well-known/oauth-protected-resource`
- **MCP & API Documentation**: `https://intermittor.fr/mcp/` · `https://intermittor.fr/docs/`
- **OpenAPI 3.1 Spec**: `https://intermittor.fr/openapi.json`

## Authentication

Supports OAuth 2.1 (`read`, `write`, `delete` scopes) as well as personal bearer tokens (`csc_...`) generated inside Intermittor's **API Access** screen.

```bash
claude mcp add --transport http intermittor https://mcp.intermittor.fr/mcp \
  --header "Authorization: Bearer $INTERMITTOR_API_KEY"
```

## Capabilities

- Query live 507-hour counter and anniversary date projection (Annexes 8 & 10)
- Simulate France Travail ARE daily allowance, franchises (CP / salaire), and *droit d'option*
- Inspect and manage CDDU contracts, cachets, and collective-bargaining timesheets (IDCC 3097, 2642, 3090, 1285)

## Links

- Website: https://intermittor.fr/
- Free 507h Calculator: https://intermittor.fr/calculateur-507h/
- Free ARE 2026–2027 Simulator: https://intermittor.fr/simulateur-intermittent/
- 27 Collective Bargaining Wage Grids: https://intermittor.fr/conventions/
- Community: https://www.reddit.com/r/intermittor/

## Run Locally (Stdio / Docker)

This repository includes a zero-dependency Node.js (>= 20) stdio MCP server (`src/index.js`) and `Dockerfile` that exposes public discovery/utility tools alongside an authenticated remote Streamable HTTP bridge:

```bash
# Run directly with Node.js (zero npm install required)
node src/index.js

# Or build & run with Docker
docker build -t intermittor-mcp .
docker run -i --rm intermittor-mcp
```
