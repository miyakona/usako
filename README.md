## Cloudflare / MCP work

The former `feature/cloudflare-mcp` Worker/D1 code was an undeployed experiment and is discarded as an implementation base. [ADR-0001](docs/decisions/ADR-0001-housework-mcp-boundary.md) defines a clean Claude-facing MCP Worker and dedicated GAS adapter, isolated from the existing LINE bot. The Cloudflare branch is reset to this `main`-based tree before implementation; no existing LINE GAS source or deployment is replaced.
