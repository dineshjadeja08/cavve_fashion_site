import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { AdminPage } from "./admin";
import { listReviewsAdmin, setReviewStatus, type ReviewStatus, type ProductReview } from "@/services/reviews";
import { recordAuditLog } from "@/lib/audit.functions";
import { notifyUser } from "@/lib/notify.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/admin/reviews")({
  component: ReviewsAdmin,
});

const TABS: ReviewStatus[] = ["pending", "approved", "rejected"];

function ReviewsAdmin() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<ReviewStatus>("pending");
  const { data = [] } = useQuery({ queryKey: ["admin-reviews", tab], queryFn: () => listReviewsAdmin(tab) });
  const [responseDraft, setResponseDraft] = useState<Record<string, string>>({});

  const act = async (r: ProductReview, status: ReviewStatus) => {
    const response = responseDraft[r.id];
    await setReviewStatus(r.id, status, response);
    await recordAuditLog({ data: {
      action: `review.${status}`,
      entity_type: "product_review",
      entity_id: r.id,
      before: { status: r.status, admin_response: r.admin_response },
      after: { status, admin_response: response ?? r.admin_response },
    }}).catch(() => {});
    if (status === "approved" || status === "rejected") {
      await notifyUser({ data: {
        user_id: r.user_id,
        type: `review.${status}`,
        title: status === "approved" ? "Your review was published" : "Your review was not approved",
        body: status === "approved" ? "Thanks for sharing your feedback." : (response || "It didn't meet our review guidelines."),
        link: `/`,
      }}).catch(() => {});
    }
    toast.success(`Review ${status}`);
    qc.invalidateQueries({ queryKey: ["admin-reviews"] });
  };

  return (
    <AdminPage title="Review Moderation">
      <div className="mb-6 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm uppercase tracking-widest ${tab === t ? "border-b-2 border-foreground -mb-px" : "text-muted-foreground"}`}>{t}</button>
        ))}
      </div>
      <div className="grid gap-4">
        {data.map((r) => (
          <div key={r.id} className="border border-border bg-background p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`h-4 w-4 ${i < r.rating ? "fill-foreground text-foreground" : "text-muted-foreground"}`} />
                  ))}
                  {r.verified_purchase && <span className="text-[10px] uppercase tracking-widest text-emerald-700">Verified</span>}
                </div>
                {r.title && <p className="mt-2 font-medium">{r.title}</p>}
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{r.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">Product {r.product_id.slice(0, 8)} · User {r.user_id.slice(0, 8)} · {new Date(r.created_at).toLocaleString()}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              <Textarea placeholder="Admin response (optional)" value={responseDraft[r.id] ?? r.admin_response ?? ""} onChange={(e) => setResponseDraft({ ...responseDraft, [r.id]: e.target.value })} />
              <div className="flex flex-wrap gap-2">
                {tab !== "approved" && <Button size="sm" onClick={() => act(r, "approved")}>Approve</Button>}
                {tab !== "rejected" && <Button size="sm" variant="outline" onClick={() => act(r, "rejected")}>Reject</Button>}
                {tab !== "pending" && <Button size="sm" variant="ghost" onClick={() => act(r, "pending")}>Re-queue</Button>}
              </div>
            </div>
          </div>
        ))}
        {data.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">No {tab} reviews.</p>}
      </div>
    </AdminPage>
  );
}
