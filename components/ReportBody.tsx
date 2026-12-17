"use client";

import React from "react";

interface ReportBodyProps {
  markdown: string;
  onCitationClick?: (sourceId: number) => void;
}

function renderInline(
  text: string,
  onCitationClick?: (sourceId: number) => void
): React.ReactNode[] {
  // Tokenize bold (**...**), inline code (`...`), italic (*...*), and numeric citations ([1], [2])
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[\d+\])/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#161A23]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-[4px] bg-[#ECEEF4] px-1.5 py-0.5 font-sans text-[14px] text-[#161A23]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    const citationMatch = part.match(/^\[(\d+)\]$/);
    if (citationMatch) {
      const sourceId = Number(citationMatch[1]);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onCitationClick?.(sourceId)}
          title={`View source ${sourceId}`}
          className="mx-0.5 inline-flex items-center rounded-[4px] bg-[#EEF0FD] px-1 py-0.5 font-sans text-[12px] font-semibold leading-none text-[#3347D6] tabular-nums transition-colors duration-[120ms] hover:bg-[#3347D6] hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#3347D6]"
        >
          {sourceId}
        </button>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isTableDivider(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function ReportBody({ markdown, onCitationClick }: ReportBodyProps) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Heading H2
    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="mt-8 mb-3 font-sans text-[20px] font-semibold leading-[28px] tracking-[-0.015em] text-[#161A23] first:mt-0"
        >
          {trimmed.slice(3)}
        </h2>
      );
      i += 1;
      continue;
    }

    // Heading H3
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="mt-6 mb-2 font-sans text-[16px] font-semibold leading-[24px] tracking-[-0.01em] text-[#161A23]"
        >
          {trimmed.slice(4)}
        </h3>
      );
      i += 1;
      continue;
    }

    // Markdown table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableDivider(lines[i + 1])
    ) {
      const headers = parseTableRow(trimmed);
      i += 2; // skip header and divider
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }

      blocks.push(
        <div
          key={`table-${i}`}
          className="my-6 overflow-x-auto rounded-[8px] border border-[#DCDFE8] bg-[#FFFFFF]"
        >
          <table className="w-full border-collapse text-left font-sans text-[14px] leading-[20px]">
            <thead>
              <tr className="border-b border-[#DCDFE8] bg-[#ECEEF4]/60">
                {headers.map((header, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-4 py-2.5 text-[13px] font-semibold text-[#161A23]"
                  >
                    {renderInline(header, onCitationClick)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-[#DCDFE8] last:border-b-0"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-4 py-2.5 align-top text-[13px] leading-[20px] text-[#161A23] tabular-nums"
                    >
                      {renderInline(row[cIdx] ?? "", onCitationClick)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="my-4 max-w-[68ch] list-disc space-y-2 pl-5 font-serif text-[17px] leading-[29px] text-[#161A23]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, onCitationClick)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-4 max-w-[68ch] list-decimal space-y-2 pl-5 font-serif text-[17px] leading-[29px] text-[#161A23]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, onCitationClick)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (gather contiguous non-empty lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("## ") &&
      !lines[i].trim().startsWith("### ") &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !(
        lines[i].trim().includes("|") &&
        i + 1 < lines.length &&
        isTableDivider(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    blocks.push(
      <p
        key={`p-${i}`}
        className="my-4 max-w-[68ch] font-serif text-[17px] leading-[29px] text-[#161A23]"
      >
        {renderInline(paraLines.join(" "), onCitationClick)}
      </p>
    );
  }

  return <div>{blocks}</div>;
}
