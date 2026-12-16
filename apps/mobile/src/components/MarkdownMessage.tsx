import { Fragment } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { colors } from "@/theme";

type Block =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string; level: number }
  | { kind: "list"; text: string; marker: string }
  | { kind: "quote"; text: string }
  | { kind: "code"; text: string };

interface MarkdownMessageProps {
  content: string;
  onOpenLink: (url: string) => void;
}

export function MarkdownMessage({ content, onOpenLink }: MarkdownMessageProps) {
  return (
    <View>
      {parseBlocks(content).map((block, index) => {
        if (block.kind === "code") {
          return (
            <ScrollView key={index} horizontal style={styles.codeBlock} contentContainerStyle={styles.codeContent}>
              <Text selectable style={styles.codeText}>{block.text}</Text>
            </ScrollView>
          );
        }
        if (block.kind === "list") {
          return (
            <View key={index} style={styles.listRow}>
              <Text style={styles.listMarker}>{block.marker}</Text>
              <InlineText text={block.text} onOpenLink={onOpenLink} />
            </View>
          );
        }
        if (block.kind === "quote") {
          return (
            <View key={index} style={styles.quote}>
              <InlineText text={block.text} onOpenLink={onOpenLink} />
            </View>
          );
        }
        if (block.kind === "heading") {
          return (
            <Text key={index} style={[styles.heading, block.level > 1 && styles.subheading]}>
              <InlineText text={block.text} onOpenLink={onOpenLink} />
            </Text>
          );
        }
        return (
          <Text key={index} style={styles.paragraph}>
            <InlineText text={block.text} onOpenLink={onOpenLink} />
          </Text>
        );
      })}
    </View>
  );
}

function InlineText({ text, onOpenLink }: { text: string; onOpenLink: (url: string) => void }) {
  const tokens = text.split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g);
  return (
    <>
      {tokens.map((token, index) => {
        const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
        if (link) {
          return (
            <Text key={index} style={styles.link} onPress={() => onOpenLink(link[2])}>
              {link[1]}
            </Text>
          );
        }
        const code = token.startsWith("`") && token.endsWith("`");
        const strong = (token.startsWith("**") && token.endsWith("**"))
          || (token.startsWith("__") && token.endsWith("__"));
        const emphasis = !strong && ((token.startsWith("*") && token.endsWith("*"))
          || (token.startsWith("_") && token.endsWith("_")));
        const value = code ? token.slice(1, -1) : strong ? token.slice(2, -2) : emphasis ? token.slice(1, -1) : token;
        const style = code ? styles.inlineCode : strong ? styles.strong : emphasis ? styles.emphasis : undefined;
        return style
          ? <Text key={index} style={style}>{value}</Text>
          : <Fragment key={index}>{value}</Fragment>;
      })}
    </>
  );
}

function parseBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let code: string[] | null = null;

  const flushParagraph = (): void => {
    if (paragraph.length) {
      blocks.push({ kind: "paragraph", text: paragraph.join("\n") });
      paragraph = [];
    }
  };

  for (const line of content.split(/\r?\n/)) {
    if (line.trimStart().startsWith("```")) {
      if (code) {
        blocks.push({ kind: "code", text: code.join("\n") });
        code = null;
      } else {
        flushParagraph();
        code = [];
      }
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      continue;
    }

    const heading = line.match(/^\s{0,3}(#{1,3})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      blocks.push({ kind: "heading", text: heading[2], level: heading[1].length });
      continue;
    }
    const list = line.match(/^\s{0,3}([-*+]|\d+[.)])\s+(.+)$/);
    if (list) {
      flushParagraph();
      blocks.push({
        kind: "list",
        text: list[2],
        marker: /^\d/.test(list[1]) ? list[1] : "•",
      });
      continue;
    }
    const quote = line.match(/^\s{0,3}>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      blocks.push({ kind: "quote", text: quote[1] });
      continue;
    }
    paragraph.push(line);
  }

  if (code) blocks.push({ kind: "code", text: code.join("\n") });
  flushParagraph();
  return blocks;
}

const styles = {
  paragraph: { marginTop: 0, marginBottom: 10, color: colors.textSoft, fontSize: 14, lineHeight: 22 },
  heading: { marginTop: 12, marginBottom: 7, color: colors.text, fontSize: 18, fontWeight: "700" as const },
  subheading: { fontSize: 15 },
  listRow: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 8, marginBottom: 6 },
  listMarker: { minWidth: 16, color: colors.accent, fontSize: 14, lineHeight: 22 },
  quote: { marginBottom: 9, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: colors.accent },
  codeBlock: { marginBottom: 10, padding: 11, borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: colors.panel },
  codeContent: { minWidth: "100%" as const },
  codeText: { color: colors.textSoft, fontFamily: "monospace", fontSize: 12, lineHeight: 19 },
  inlineCode: { paddingHorizontal: 3, borderRadius: 3, backgroundColor: colors.panelRaised, color: "#d5e6bd", fontFamily: "monospace", fontSize: 12 },
  strong: { color: colors.text, fontWeight: "700" as const },
  emphasis: { fontStyle: "italic" as const },
  link: { color: colors.accent, textDecorationLine: "underline" as const },
};
