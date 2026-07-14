import CopyButton from "@/components/CopyButton";
import SectionCard from "./SectionCard";

export default function McpSection({ baseUrl }: { baseUrl: string }) {
  const addCommand = `claude mcp add vulnbase --env VULNBASE_API_TOKEN=<token from Users section> -- python D:/vulnbase/mcp/server.py`;

  return (
    <SectionCard title="Claude Code / MCP">
      <div className="flex items-center gap-1.5 mb-3">
        <span className="w-1.5 h-1.5 rounded-full bg-success" />
        <span className="text-[12.5px] text-text-secondary">API online</span>
      </div>

      <p className="text-[12.5px] text-text-muted mb-3">
        Exposes this VulnBase instance&apos;s CVE feed, writeups, and stack matches to Claude Code as MCP
        tools (search_cves, get_cve_detail, search_writeups, check_stack), backed by the REST API
        below. Pair with the <code className="font-mono text-text-secondary">vulnbase-cve</code>{" "}
        skill for VAPT/bug-bounty methodology.
      </p>

      <div className="flex items-center gap-2 mb-2">
        <span className="font-mono text-[12px] flex-1 truncate bg-elevated border border-border rounded-[3px] px-2.5 py-1.5 text-text-secondary">
          {baseUrl}
        </span>
        <CopyButton value={baseUrl} label="Copy" />
      </div>

      <div className="flex items-center gap-2">
        <span className="font-mono text-[11.5px] flex-1 truncate bg-elevated border border-border rounded-[3px] px-2.5 py-1.5 text-text-secondary">
          {addCommand}
        </span>
        <CopyButton value={addCommand} label="Copy" />
      </div>
    </SectionCard>
  );
}
