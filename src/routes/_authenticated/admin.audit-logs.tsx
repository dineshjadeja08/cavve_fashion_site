import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AdminPage } from "./admin";
import { listAuditLogs, type AuditLog } from "@/services/audit-logs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/audit-logs")({
  component: AuditLogsAdmin,
});

function AuditLogsAdmin() {
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const { data = [], refetch, isFetching } = useQuery({
    queryKey: ["admin-audit-logs", entityType, action],
    queryFn: () => listAuditLogs({ entityType: entityType || undefined, action: action || undefined, limit: 200 }),
  });
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <AdminPage title="Audit Logs">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid gap-1"><label className="text-xs uppercase tracking-widest text-muted-foreground">Entity type</label><Input value={entityType} onChange={(e) => setEntityType(e.target.value)} placeholder="order, product…" className="w-48" /></div>
        <div className="grid gap-1"><label className="text-xs uppercase tracking-widest text-muted-foreground">Action</label><Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="update, delete…" className="w-48" /></div>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>Refresh</Button>
      </div>
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground">
            <tr><th className="p-3">When</th><th className="p-3">Actor</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">IP</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {data.map((l: AuditLog) => (
              <FragmentRows key={l.id} l={l} open={openId === l.id} onToggle={() => setOpenId(openId === l.id ? null : l.id)} />
            ))}
            {data.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No audit logs found.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}

function FragmentRows({ l, open, onToggle }: { l: AuditLog; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr className="border-b border-border">
        <td className="p-3 text-muted-foreground">{new Date(l.created_at).toLocaleString()}</td>
        <td className="p-3">{l.actor_email ?? l.actor_id?.slice(0, 8) ?? "—"}</td>
        <td className="p-3 font-medium">{l.action}</td>
        <td className="p-3">{l.entity_type}{l.entity_id ? ` · ${l.entity_id.slice(0, 8)}` : ""}</td>
        <td className="p-3 text-muted-foreground">{l.ip ?? "—"}</td>
        <td className="p-3 text-right"><button className="text-xs underline" onClick={onToggle}>{open ? "Hide" : "Inspect"}</button></td>
      </tr>
      {open && (
        <tr className="border-b border-border bg-secondary/30">
          <td colSpan={6} className="p-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div><p className="text-xs uppercase tracking-widest text-muted-foreground">Before</p><pre className="mt-1 max-h-64 overflow-auto bg-background p-3 text-xs">{JSON.stringify(l.before, null, 2)}</pre></div>
              <div><p className="text-xs uppercase tracking-widest text-muted-foreground">After</p><pre className="mt-1 max-h-64 overflow-auto bg-background p-3 text-xs">{JSON.stringify(l.after, null, 2)}</pre></div>
            </div>
            <div className="mt-3"><p className="text-xs uppercase tracking-widest text-muted-foreground">Metadata</p><pre className="mt-1 max-h-40 overflow-auto bg-background p-3 text-xs">{JSON.stringify(l.metadata, null, 2)}</pre></div>
          </td>
        </tr>
      )}
    </>
  );
}
