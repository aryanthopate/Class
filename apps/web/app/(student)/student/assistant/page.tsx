"use client";

import { useState } from "react";
import { Loader2, Send, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { WakingUpBanner } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api-client";

export default function StudentAssistantPage() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [wakingUp, setWakingUp] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; text: string; citation?: string }>>([
    {
      role: "assistant",
      text: "Ask me anything about your published lectures and notes. All answers are grounded in your authorized classroom materials.",
      citation: "AI-generated study aid · OpenRouter :free",
    },
  ]);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    const q = prompt.trim();
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setPrompt("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sign in to use the AI Study Assistant.");

      const res = await apiFetch<{ answer: string; model: string; notice: string }>(
        "/api/ai/ask",
        {
          method: "POST",
          token,
          onWakingUp: setWakingUp,
          body: JSON.stringify({ question: q }),
        }
      );

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.answer,
          citation: `${res.notice} (${res.model})`,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: err instanceof Error ? err.message : "AI is currently busy. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="AI Study Assistant"
        description="Grounded Q&A over your authorized lecture transcripts and notes."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "AI Study Assistant" }]}
        actions={<StatusBadge tone="indigo" label="AI-Generated · Cited" />}
      />

      <WakingUpBanner visible={wakingUp} />

      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="space-y-3 max-h-[50vh] overflow-y-auto">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`rounded-lg p-3 text-xs ${
                m.role === "user"
                  ? "ml-auto max-w-md bg-primary text-white"
                  : "mr-auto max-w-xl border border-border bg-muted/40 text-foreground"
              }`}
            >
              {m.role === "assistant" && (
                <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#6558D3]">
                  <Sparkles className="size-3" />
                  Classefy AI
                </div>
              )}
              <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
              {m.citation && (
                <p className="mt-1.5 text-[10px] text-muted-foreground">{m.citation}</p>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAsk} className="flex gap-2 border-t border-border pt-4">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a question about your lectures..."
            className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs"
          />
          <Button type="submit" size="sm" disabled={loading}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
            Ask
          </Button>
        </form>
      </div>
    </div>
  );
}
