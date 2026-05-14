import fs from "fs/promises";
import path from "path";
import Handlebars from "handlebars";

const TEMPLATE_DIR = path.join(process.cwd(), "templates");

const cache = new Map<string, HandlebarsTemplateDelegate>();

Handlebars.registerHelper("eq", (a: unknown, b: unknown) => a === b);
Handlebars.registerHelper("formatDate", (d: string | Date | undefined) => {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
});

export async function renderTemplate(
  name: string,
  context: Record<string, unknown>
): Promise<string> {
  let tmpl = cache.get(name);
  if (!tmpl) {
    const raw = await fs.readFile(path.join(TEMPLATE_DIR, `${name}.html`), "utf8");
    tmpl = Handlebars.compile(raw);
    if (process.env.NODE_ENV === "production") cache.set(name, tmpl);
  }
  return tmpl(context);
}
