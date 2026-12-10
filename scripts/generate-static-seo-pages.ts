import fs from "node:fs"
import path from "node:path"

import {
  SITE,
  formatDate,
  homeContent,
  sitePages,
  toolContent,
  type ArticleContent,
  type ContentSection,
  type Faq,
  type SourceLink,
} from "../src/content"
import {
  examFamilies,
  type ExamFamily,
} from "../src/exam-families"
import {
  presetFieldHref,
} from "../src/exam-presets"
import { seoGuides, type SeoGuide } from "../src/seo-data"

type StaticPage = {
  pathName: string
  title: string
  description: string
  body: string
  robots?: "index,follow" | "noindex,follow"
  type?: "website" | "article"
  jsonLd?: Record<string, unknown>
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

function replaceMeta(html: string, selector: RegExp, replacement: string) {
  return html.replace(selector, replacement)
}

function pageHtml(
  baseHtml: string,
  siteUrl: string,
  pathName: string,
  title: string,
  description: string,
  body: string,
  jsonLd: Record<string, unknown> | undefined,
  robots: "index,follow" | "noindex,follow",
  ogType: "website" | "article"
) {
  const canonical = `${siteUrl}${pathName === "/" ? "/" : pathName}`
  let html = baseHtml
  html = replaceMeta(
    html,
    /<title>[\s\S]*?<\/title>/,
    `<title>${escapeHtml(title)}</title>`
  )
  html = replaceMeta(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeHtml(description)}" />`
  )
  html = replaceMeta(
    html,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/,
    `<meta name="robots" content="${robots}" />`
  )
  html = replaceMeta(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${canonical}" />`
  )
  html = replaceMeta(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${canonical}" />`
  )
  html = replaceMeta(
    html,
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:type" content="${ogType}" />`
  )
  html = replaceMeta(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  )
  html = replaceMeta(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  )
  html = replaceMeta(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  )
  html = replaceMeta(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  )
  if (jsonLd) {
    html = html.replace(
      "</head>",
      `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n  </head>`
    )
  }
  html = html.replace('<div id="root"></div>', `<div id="root">${body}</div>`)
  return html
}

function sectionHtml(section: ContentSection) {
  const paragraphs = (section.paragraphs ?? [])
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("")
  const bullets = section.bullets?.length
    ? `<ul>${section.bullets
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("")}</ul>`
    : ""
  return `<section><h2>${escapeHtml(section.heading)}</h2>${paragraphs}${bullets}</section>`
}

function faqsHtml(faqs: Faq[]) {
  if (!faqs.length) return ""
  return `<section><h2>Frequently asked questions</h2>${faqs
    .map(
      (faq) =>
        `<div class="faq-item"><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></div>`
    )
    .join("")}</section>`
}

function sourcesHtml(sources?: SourceLink[]) {
  if (!sources?.length) return ""
  return `<section><h2>Sources and further reading</h2><ul>${sources
    .map(
      (source) =>
        `<li><a href="${escapeHtml(source.url)}" rel="noopener noreferrer">${escapeHtml(source.label)}</a></li>`
    )
    .join("")}</ul></section>`
}

function staticHeader() {
  return `<header class="site-header"><div class="shell-width header-inner"><a class="wordmark" href="/" aria-label="FormPack home"><span class="wordmark-mark" aria-hidden="true">FP</span><span>FormPack</span></a><nav class="desktop-nav" aria-label="Primary navigation"><a href="/quick-tools">Compress files</a><a href="/prepare">Prepare a pack</a></nav></div></header>`
}

function staticFooter() {
  const year = new Date().getFullYear()
  return `<footer class="site-footer"><div class="shell-width footer-main"><div class="footer-brand"><span class="footer-name">FormPack</span><p>Private file preparation for strict application forms.</p></div><nav class="footer-group" aria-label="Tools"><h2 class="footer-heading">Tools</h2><a href="/fix">Fix a rejection</a><a href="/batch">Batch compress</a><a href="/file-checker">Check a file</a></nav><nav class="footer-group" aria-label="Learn"><h2 class="footer-heading">Learn</h2><a href="/about">About</a><a href="/editorial">Editorial</a><a href="/contact">Contact</a></nav><nav class="footer-group" aria-label="Legal"><h2 class="footer-heading">Legal</h2><a href="/privacy">Privacy</a><a href="/cookies">Cookies</a><a href="/terms">Terms</a><a href="/limitations">Limitations</a></nav></div><div class="shell-width footer-bottom"><p class="footer-copy" dir="ltr">© ${year} FormPack</p><p class="footer-note">FormPack checks file rules. It cannot guarantee approval by a portal or authority. Always confirm the current official instructions.</p><a class="footer-top" href="#top">Back to top ↑</a></div></footer>`
}

function staticShell(body: string) {
  return `<div class="site-shell" id="top">${staticHeader()}${body}${staticFooter()}</div>`
}

function articleBodyHtml(content: ArticleContent) {
  return [
    ...content.intro.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`),
    ...content.sections.map(sectionHtml),
    faqsHtml(content.faqs),
    sourcesHtml(content.sources),
  ].join("")
}

function articlePageBody(content: ArticleContent, extra = "") {
  const meta = `<div class="guide-article-meta"><span>By ${escapeHtml(
    SITE.author
  )}</span><span>Last updated ${escapeHtml(
    formatDate(content.updatedAt)
  )}</span></div>`
  return staticShell(
    `<main id="main-content" class="page-frame shell-width"><article class="guide-article">${meta}<h1>${escapeHtml(
      content.title
    )}</h1>${articleBodyHtml(content)}${extra}</article></main>`
  )
}

function homeBody() {
  return staticShell(
    `<main id="main-content" class="page-frame shell-width"><article class="guide-article"><div class="guide-article-meta"><span>By ${escapeHtml(
      SITE.author
    )}</span><span>Last updated ${escapeHtml(
      formatDate(homeContent.updatedAt)
    )}</span></div><h1>Hit the exact size range.</h1>${articleBodyHtml(
      homeContent
    )}<p><a href="/photo-compressor">Compress a photo</a> · <a href="/pdf-compressor">Compress a PDF</a> · <a href="/photo-to-pdf">Combine images into a PDF</a> · <a href="/quick-tools/image-dimensions">Resize an image</a></p></article></main>`
  )
}

function guideBody(_guide: SeoGuide) {
  return staticShell(
    `<main id="main-content" class="page-frame shell-width"><article class="guide-article"><h1>This guide is temporarily unavailable</h1><p>This page previously contained an AI-drafted guide that was not checked by a person against current official instructions. It has been taken down because it could be inaccurate or out of date. Refer to the current instructions from the relevant application authority.</p><p><a href="/quick-tools">Use the file tools</a> · <a href="/contact">Report a correction</a></p></article></main>`
  )
}

function guideIndexBody() {
  return staticShell(
    `<main id="main-content" class="page-frame shell-width"><article class="guide-article"><h1>Guides temporarily paused</h1><p>Earlier guides were drafted with AI and published without human fact-checking, so they may be inaccurate or out of date. We have removed them from this site while we work on a reliable review process. Use the current official instructions for your application.</p><p><a href="/quick-tools">Use the file tools</a> · <a href="/contact">Contact FormPack</a></p></article></main>`
  )
}

function presetIndexBody() {
  return staticShell(
    `<main id="main-content" class="page-frame shell-width"><article class="guide-article"><h1>Exam presets temporarily paused</h1><p>FormPack has withdrawn exam presets until their cycle-specific requirements can be checked against current official notices. Enter the values shown on your current application notice in the file tools.</p><p><a href="/prepare">Enter your requirements</a> · <a href="/quick-tools">Open quick tools</a></p></article></main>`
  )
}

function presetBody(_family: ExamFamily) {
  return staticShell(
    `<main id="main-content" class="page-frame shell-width"><article class="guide-article"><h1>Exam preset temporarily paused</h1><p>FormPack has withdrawn this exam preset while its current-cycle requirements are checked against official notices. Use the current application notice as your source of requirements.</p><p><a href="/prepare">Enter your requirements</a> · <a href="/quick-tools">Open quick tools</a></p></article></main>`
  )
}

function toolBody(pathName: string) {
  const content = toolContent[pathName]
  return articlePageBody(
    content,
    `<p><a href="/">Return to FormPack</a> · <a href="/quick-tools">More quick tools</a></p>`
  )
}

function homeSchema(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: SITE.name,
        url: siteUrl,
        description: homeContent.description,
      },
      {
        "@type": "Organization",
        name: SITE.name,
        url: siteUrl,
        email: SITE.email,
      },
    ],
  }
}

function toolSchema(pathName: string, siteUrl: string) {
  const content = toolContent[pathName]
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: content.title,
    description: content.description,
    url: `${siteUrl}${pathName}`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    isPartOf: { "@type": "WebSite", name: SITE.name, url: siteUrl },
  }
}

function policySchema(content: ArticleContent, pathName: string, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: content.title,
    description: content.description,
    url: `${siteUrl}${pathName}`,
    dateModified: content.updatedAt,
    isPartOf: { "@type": "WebSite", name: SITE.name, url: siteUrl },
  }
}

export function generateStaticSeoPages(root = process.cwd()) {
  const outDir = path.join(root, "dist")
  const rawBaseHtml = fs.readFileSync(path.join(outDir, "index.html"), "utf8")
  const assetsDir = path.join(outDir, "assets")
  const fontFile = fs.existsSync(assetsDir)
    ? fs
        .readdirSync(assetsDir)
        .find((file) => /^geist-latin-wght-normal-.*\.woff2$/.test(file))
    : undefined
  const fontPreload = fontFile
    ? `<link rel="preload" href="/assets/${fontFile}" as="font" type="font/woff2" crossorigin />\n  `
    : ""
  const baseHtml = rawBaseHtml.replace("</head>", `${fontPreload}</head>`)
  const siteUrl = (process.env.VITE_SITE_URL ?? SITE.url).replace(/\/$/, "")

  const utilityPages: Record<string, string> = {
    "/prepare": "What are you applying for? | FormPack",
    "/prepare/requirements": "Set the rule for each file. | FormPack",
    "/prepare/files": "Add files from this device. | FormPack",
    "/prepare/file/photo": "Inspect photo. | FormPack",
    "/prepare/file/signature": "Inspect signature. | FormPack",
    "/prepare/file/certificate": "Inspect certificate. | FormPack",
    "/prepare/check": "Check every rule before download. | FormPack",
    "/prepare/download": "Your pack is ready to leave this browser. | FormPack",
    "/fix": "What did the portal reject? | FormPack",
    "/fix/requirements": "Copy the portal rule. | FormPack",
    "/fix/file": "Add the rejected file. | FormPack",
    "/fix/result": "Review the correction. | FormPack",
    "/quick-tools": "Fix one file without making a pack. | FormPack",
  }
  const utilityBody = staticShell(
    `<main id="main-content" class="page-frame shell-width"><h1>FormPack file workflow</h1><p>This interactive utility is not a search landing page. Visit the home page to learn about local file preparation, or open a focused tool from the quick tools list.</p><p><a href="/">Return to FormPack</a> · <a href="/quick-tools">Quick tools</a></p></main>`
  )

  const pages: StaticPage[] = [
    {
      pathName: "/",
      title: "FormPack — Exact-size photo and PDF tools",
      description: homeContent.description,
      body: homeBody(),
      jsonLd: homeSchema(siteUrl),
    },
    {
      pathName: "/presets",
      title: "Exam photo and signature presets | FormPack",
      description:
        "Browse exam-specific photo, signature, thumb impression, and declaration rules for SSC, IBPS, SBI, RRB, NTA, and other applications.",
      body: presetIndexBody(),
      robots: "noindex,follow",
    },
    ...examFamilies.map((family) => ({
      pathName: `/presets/${family.slug}`,
      title: `${family.name} preset paused | FormPack`,
      description: "This exam preset is paused while current requirements are verified.",
      body: presetBody(family),
      robots: "noindex,follow" as const,
    })),
    {
      pathName: "/guides",
      title: "Guides temporarily paused | FormPack",
      description: "FormPack guides are temporarily paused while a human review process is developed.",
      body: guideIndexBody(),
      robots: "noindex,follow",
    },
    ...seoGuides.map((guide) => ({
      pathName: `/guides/${guide.slug}`,
      title: "Guide temporarily unavailable | FormPack",
      description: "This FormPack guide is temporarily unavailable while its content review process is improved.",
      body: guideBody(guide),
      robots: "noindex,follow" as const,
    })),
    ...Object.keys(toolContent).map((pathName) => ({
      pathName,
      title: `${toolContent[pathName].title} | FormPack`,
      description: toolContent[pathName].description,
      body: toolBody(pathName),
      jsonLd: toolSchema(pathName, siteUrl),
    })),
    {
      pathName: "/about",
      title: "About FormPack",
      description: sitePages.about.description,
      body: articlePageBody(sitePages.about),
      jsonLd: policySchema(sitePages.about, "/about", siteUrl),
    },
    {
      pathName: "/contact",
      title: "Contact FormPack",
      description: sitePages.contact.description,
      body: articlePageBody(
        sitePages.contact,
        `<p><a href="mailto:${escapeHtml(SITE.email)}">${escapeHtml(SITE.email)}</a></p>`
      ),
      jsonLd: policySchema(sitePages.contact, "/contact", siteUrl),
    },
    {
      pathName: "/privacy",
      title: "Your documents stay on your device | FormPack",
      description: sitePages.privacy.description,
      body: articlePageBody(sitePages.privacy),
      jsonLd: policySchema(sitePages.privacy, "/privacy", siteUrl),
    },
    {
      pathName: "/limitations",
      title: "What FormPack can and cannot confirm | FormPack",
      description: sitePages.limitations.description,
      body: articlePageBody(sitePages.limitations),
      jsonLd: policySchema(sitePages.limitations, "/limitations", siteUrl),
    },
    {
      pathName: "/terms",
      title: "Terms of Use | FormPack",
      description: sitePages.terms.description,
      body: articlePageBody(sitePages.terms),
      jsonLd: policySchema(sitePages.terms, "/terms", siteUrl),
    },
    {
      pathName: "/editorial",
      title: "Editorial Policy | FormPack",
      description: sitePages.editorial.description,
      body: articlePageBody(sitePages.editorial),
      jsonLd: policySchema(sitePages.editorial, "/editorial", siteUrl),
    },
    {
      pathName: "/cookies",
      title: "Cookie Policy | FormPack",
      description: sitePages.cookies.description,
      body: articlePageBody(sitePages.cookies),
      jsonLd: policySchema(sitePages.cookies, "/cookies", siteUrl),
    },
    ...Object.entries(utilityPages).map(([pathName, title]) => ({
      pathName,
      title,
      description:
        "Interactive FormPack workflow for checking application files locally.",
      body: utilityBody,
      robots: "noindex,follow" as const,
    })),
  ]

  for (const page of pages) {
    const target =
      page.pathName === "/"
        ? path.join(outDir, "index.html")
        : path.join(outDir, page.pathName.replace(/^\//, ""), "index.html")
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(
      target,
      pageHtml(
        baseHtml,
        siteUrl,
        page.pathName,
        page.title,
        page.description,
        page.body,
        page.jsonLd,
        page.robots ?? "index,follow",
        page.type ?? "website"
      )
    )
  }

  console.log(`Generated ${pages.length} static SEO pages.`)
}
