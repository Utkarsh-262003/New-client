import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="page" style={{ paddingBlock: "var(--space-9)", display: "grid", gap: "var(--space-5)", justifyItems: "start" }}>
      <p className="kicker">Error 404</p>
      <h1 style={{ fontSize: "var(--text-3xl)", lineHeight: 1.02, maxWidth: "16ch" }}>No signal on this page.</h1>
      <p style={{ color: "var(--ink-2)", maxWidth: "48ch" }}>The address may be mistyped, or the page moved. Everything else is one tap away.</p>
      <Button href="/" icon="arrowRight">Back to the front page</Button>
    </div>
  );
}
