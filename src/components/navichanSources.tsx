import type { ChatSource } from "@/lib/navichanChatSources";

export function NavichanSources({ sources }: { sources?: ChatSource[] }) {
  if (!sources?.length) return null;
  return (
    <details className="mt-8 text-left text-slate-700">
      <summary className="cursor-pointer">出典（{sources.length}件）</summary>
      <ul className="list-disc pl-24">
        {sources.map(({ title, url }) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener noreferrer" className="break-words underline">{title}</a>
          </li>
        ))}
      </ul>
    </details>
  );
}
