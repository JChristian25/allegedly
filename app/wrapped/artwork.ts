import type { Story } from "./story"

export type SummaryScreen = "overview" | "career"

export const summaryScreens: readonly {
  id: SummaryScreen
  label: string
  short: string
}[] = [
  { id: "overview", label: "Card 1 · Overview", short: "Overview" },
  { id: "career", label: "Card 2 · Career & Stack", short: "Career & Stack" },
] as const

export interface WrappedTheme {
  name: string
  isDark: boolean
  bg: string
  shellBorder: string
  panelBg: string
  panelBorder: string
  trackBg: string
  ink: string
  muted: string
  accentText: string
  avatarBg: string
  avatarInk: string
  avatarBorder: string
  pillBg: string
  pillBorder: string
  pillInk: string
  timelineBg: string
  timelineInk: string
  timelineBarMuted: string
  contribBg: string
  contribInk: string
  contribBarMuted: string
  streakBg: string
  streakInk: string
  streakPipMuted: string
  dayBg: string
  dayInk: string
  peakBg: string
  peakInk: string
  langSwatches: readonly [string, string, string, string, string]
  heat: readonly [string, string, string, string, string]
  swatchDots: readonly [string, string, string, string]
}

export const themes: readonly WrappedTheme[] = [
  {
    name: "Pistachio",
    isDark: true,
    bg: "#101116",
    shellBorder: "rgba(255,255,255,0.09)",
    panelBg: "#181a22",
    panelBorder: "rgba(255,255,255,0.07)",
    trackBg: "rgba(255,255,255,0.07)",
    ink: "#f2f0ea",
    muted: "#9296a6",
    accentText: "#b8e07c",
    avatarBg: "#242733",
    avatarInk: "#b8e07c",
    avatarBorder: "rgba(255,255,255,0.14)",
    pillBg: "#1c1f29",
    pillBorder: "rgba(255,255,255,0.1)",
    pillInk: "#b8e07c",
    timelineBg: "#b8e07c",
    timelineInk: "#131c0d",
    timelineBarMuted: "rgba(19,28,13,0.22)",
    contribBg: "#f2df9b",
    contribInk: "#1c180c",
    contribBarMuted: "rgba(28,24,12,0.2)",
    streakBg: "#f08e72",
    streakInk: "#1f110d",
    streakPipMuted: "rgba(31,17,13,0.22)",
    dayBg: "#c0b2f0",
    dayInk: "#171326",
    peakBg: "#5d8cc9",
    peakInk: "#f6f8fc",
    langSwatches: ["#b8e07c", "#f08e72", "#c0b2f0", "#f2df9b", "#6fa0de"],
    heat: ["#222530", "#3a5428", "#5e873e", "#8ab85d", "#b8e07c"],
    swatchDots: ["#b8e07c", "#f2df9b", "#f08e72", "#c0b2f0"],
  },
  {
    name: "Alabaster",
    isDark: false,
    bg: "#f5f2ea",
    shellBorder: "rgba(24,22,19,0.11)",
    panelBg: "#ffffff",
    panelBorder: "rgba(24,22,19,0.08)",
    trackBg: "rgba(24,22,19,0.08)",
    ink: "#181715",
    muted: "#6b675e",
    accentText: "#456e25",
    avatarBg: "#e9e4d9",
    avatarInk: "#2a4515",
    avatarBorder: "rgba(24,22,19,0.12)",
    pillBg: "#eae5da",
    pillBorder: "rgba(24,22,19,0.1)",
    pillInk: "#25231e",
    timelineBg: "#b7dc82",
    timelineInk: "#141f0c",
    timelineBarMuted: "rgba(20,31,12,0.22)",
    contribBg: "#f3df9e",
    contribInk: "#1c180c",
    contribBarMuted: "rgba(28,24,12,0.2)",
    streakBg: "#f09a7e",
    streakInk: "#21120d",
    streakPipMuted: "rgba(33,18,13,0.2)",
    dayBg: "#c7baf2",
    dayInk: "#181426",
    peakBg: "#252730",
    peakInk: "#f5f2ea",
    langSwatches: ["#6d9e3c", "#db795a", "#8372c7", "#cfa748", "#4d78b0"],
    heat: ["#ebe8df", "#cde6a8", "#9cc965", "#6ca137", "#3f6e1a"],
    swatchDots: ["#b7dc82", "#f3df9e", "#f09a7e", "#252730"],
  },
  {
    name: "Allegedly",
    isDark: true,
    bg: "#0d0f17",
    shellBorder: "rgba(238,240,245,0.1)",
    panelBg: "#141824",
    panelBorder: "rgba(238,240,245,0.08)",
    trackBg: "rgba(238,240,245,0.08)",
    ink: "#eef0f5",
    muted: "#8c94aa",
    accentText: "#bce378",
    avatarBg: "#1d2233",
    avatarInk: "#bce378",
    avatarBorder: "rgba(238,240,245,0.14)",
    pillBg: "#181d2b",
    pillBorder: "rgba(238,240,245,0.1)",
    pillInk: "#bce378",
    timelineBg: "#bce378",
    timelineInk: "#111a08",
    timelineBarMuted: "rgba(17,26,8,0.22)",
    contribBg: "#efe4b8",
    contribInk: "#18160d",
    contribBarMuted: "rgba(24,22,13,0.2)",
    streakBg: "#f2a06b",
    streakInk: "#211309",
    streakPipMuted: "rgba(33,19,9,0.22)",
    dayBg: "#9abce8",
    dayInk: "#101926",
    peakBg: "#4e6c9e",
    peakInk: "#f3f6fc",
    langSwatches: ["#bce378", "#f2a06b", "#9abce8", "#efe4b8", "#c5a9e8"],
    heat: ["#1c2130", "#334d1d", "#56802d", "#86b54c", "#bce378"],
    swatchDots: ["#bce378", "#f2a06b", "#efe4b8", "#4e6c9e"],
  },
  {
    name: "Sorbet",
    isDark: true,
    bg: "#13121c",
    shellBorder: "rgba(244,240,250,0.09)",
    panelBg: "#1c1a28",
    panelBorder: "rgba(244,240,250,0.07)",
    trackBg: "rgba(244,240,250,0.08)",
    ink: "#f4f1f8",
    muted: "#9a94ac",
    accentText: "#8cd9cb",
    avatarBg: "#272438",
    avatarInk: "#8cd9cb",
    avatarBorder: "rgba(244,240,250,0.14)",
    pillBg: "#221f30",
    pillBorder: "rgba(244,240,250,0.1)",
    pillInk: "#8cd9cb",
    timelineBg: "#8cd9cb",
    timelineInk: "#0c1f1c",
    timelineBarMuted: "rgba(12,31,28,0.22)",
    contribBg: "#f3e096",
    contribInk: "#1d190b",
    contribBarMuted: "rgba(29,25,11,0.2)",
    streakBg: "#f099ac",
    streakInk: "#241016",
    streakPipMuted: "rgba(36,16,22,0.22)",
    dayBg: "#bdaef2",
    dayInk: "#181326",
    peakBg: "#645ca8",
    peakInk: "#f6f4fc",
    langSwatches: ["#8cd9cb", "#f099ac", "#f3e096", "#bdaef2", "#7ca6e0"],
    heat: ["#252336", "#234a44", "#3b7d72", "#5fb0a2", "#8cd9cb"],
    swatchDots: ["#8cd9cb", "#f3e096", "#f099ac", "#bdaef2"],
  },
] as const

export const beats = [0, 2.0, 4.5, 7.0, 9.2, 12.0] as const
export const duration = beats[5]

const MONTH_LETTERS = [
  "J",
  "F",
  "M",
  "A",
  "M",
  "J",
  "J",
  "A",
  "S",
  "O",
  "N",
  "D",
] as const

const ease = (n: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, n)), 3)

function formatCompact(n: number) {
  if (n >= 1_000_000) {
    return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M"
  }
  if (n >= 10_000) return Math.round(n / 1_000) + "k"
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "k"
  return String(n)
}

function setFont(
  c: CanvasRenderingContext2D,
  weight: string,
  size: number,
  family: string
) {
  c.font = `${weight} ${size}px ${family}`
}

function fitFont(
  c: CanvasRenderingContext2D,
  text: string,
  weight: string,
  maxSize: number,
  minSize: number,
  family: string,
  maxWidth: number
) {
  let size = maxSize
  setFont(c, weight, size, family)
  let width = c.measureText(text).width
  while (width > maxWidth && size > minSize) {
    size = Math.max(minSize, size - 0.5)
    setFont(c, weight, size, family)
    width = c.measureText(text).width
  }
  return { size, width }
}

function truncateText(
  c: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
) {
  if (c.measureText(text).width <= maxWidth) return text
  const ellipsis = "…"
  let end = text.length
  while (
    end > 1 &&
    c.measureText(text.slice(0, end) + ellipsis).width > maxWidth
  ) {
    end -= 1
  }
  return text.slice(0, end) + ellipsis
}

function drawAvatar(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  handle: string,
  x: number,
  y: number,
  size: number,
  r: number,
  theme: WrappedTheme,
  displayFont: string
) {
  c.save()
  c.beginPath()
  c.roundRect(x, y, size, size, r)
  c.clip()

  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight)
    const dw = img.naturalWidth * scale
    const dh = img.naturalHeight * scale
    c.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh)
  } else {
    c.fillStyle = theme.avatarBg
    c.fillRect(x, y, size, size)
    const initials = handle.replace(/^@/, "").slice(0, 2).toUpperCase() || "GH"
    setFont(c, "800", Math.round(size * 0.36), displayFont)
    c.fillStyle = theme.avatarInk
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText(initials, x + size / 2, y + size / 2 + 1)
    c.textAlign = "left"
    c.textBaseline = "alphabetic"
  }
  c.restore()

  c.save()
  c.strokeStyle = theme.avatarBorder
  c.lineWidth = 1
  c.beginPath()
  c.roundRect(x, y, size, size, r)
  c.stroke()
  c.restore()
}

function drawPill(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  h: number,
  bg: string,
  ink: string,
  monoFont: string,
  fontSize = 9,
  padX = 8,
  border?: string
) {
  setFont(c, "600", fontSize, monoFont)
  const textW = c.measureText(text).width
  const w = Math.ceil(textW + padX * 2)
  c.fillStyle = bg
  c.beginPath()
  c.roundRect(x, y, w, h, h / 2)
  c.fill()
  if (border) {
    c.strokeStyle = border
    c.lineWidth = 1
    c.stroke()
  }
  c.fillStyle = ink
  c.textBaseline = "middle"
  c.fillText(text, x + padX, y + h / 2 + 0.5)
  c.textBaseline = "alphabetic"
  return w
}

function drawShell(c: CanvasRenderingContext2D, theme: WrappedTheme) {
  c.fillStyle = theme.bg
  c.fillRect(0, 0, 360, 640)
  c.strokeStyle = theme.shellBorder
  c.lineWidth = 1
  c.beginPath()
  c.roundRect(8, 8, 344, 624, 24)
  c.stroke()
}

function drawMasthead(
  c: CanvasRenderingContext2D,
  pillText: string,
  theme: WrappedTheme,
  displayFont: string,
  monoFont: string
) {
  setFont(c, "800", 15, displayFont)
  c.fillStyle = theme.ink
  c.fillText("Allegedly-wrapped", 22, 38)

  setFont(c, "600", 9, monoFont)
  const pillW = Math.ceil(c.measureText(pillText).width + 18)
  drawPill(
    c,
    pillText,
    340 - pillW,
    22,
    22,
    theme.pillBg,
    theme.pillInk,
    monoFont,
    9,
    9,
    theme.pillBorder
  )
}

function drawFooter(
  c: CanvasRenderingContext2D,
  rightText: string,
  theme: WrappedTheme,
  monoFont: string
) {
  setFont(c, "500", 8.5, monoFont)
  c.fillStyle = theme.muted
  c.fillText("allegedly / wrapped", 22, 616)
  c.textAlign = "right"
  c.fillText(rightText, 338, 616)
  c.textAlign = "left"
}

// CARD 1: Overview (2026 Snapshot)
function drawOverviewCard(
  c: CanvasRenderingContext2D,
  story: Story,
  demo: boolean,
  theme: WrappedTheme,
  displayFont: string,
  monoFont: string,
  avatarImg: HTMLImageElement | null
) {
  drawShell(c, theme)
  drawMasthead(c, `${story.year} · ${story.rankBadge}`, theme, displayFont, monoFont)

  // Row 1: Identity Bar (y = 54..134, h = 80)
  c.fillStyle = theme.panelBg
  c.strokeStyle = theme.panelBorder
  c.lineWidth = 1
  c.beginPath()
  c.roundRect(20, 54, 320, 80, 18)
  c.fill()
  c.stroke()

  drawAvatar(c, avatarImg, story.handle, 32, 67, 54, 13, theme, displayFont)

  const estPillText = story.joined
    ? `Est. ${story.joined.monthYear}`
    : `${story.active} active`
  setFont(c, "600", 8.5, monoFont)
  const estPillW = Math.ceil(c.measureText(estPillText).width + 16)
  drawPill(
    c,
    estPillText,
    328 - estPillW,
    70,
    22,
    theme.timelineBg,
    theme.timelineInk,
    monoFont,
    8.5,
    8
  )

  const idMaxW = Math.max(80, 328 - estPillW - 104)
  const handleStr = "@" + story.handle
  fitFont(c, handleStr, "700", 15, 11, displayFont, idMaxW)
  c.fillStyle = theme.ink
  c.fillText(truncateText(c, handleStr, idMaxW), 96, 86)

  setFont(c, "600", 9.5, monoFont)
  c.fillStyle = theme.accentText
  c.fillText(story.archetype, 96, 105, 130)

  setFont(c, "500", 8.5, monoFont)
  c.fillStyle = theme.muted
  c.fillText(story.cadencePersona, 96, 120, 130)

  if (story.joined) {
    c.textAlign = "right"
    c.fillText(story.joined.ageLabel + " on GitHub", 328, 116)
    c.textAlign = "left"
  }

  // Row 2: Panoramic 2026 Contributions Hero (y = 142..302, h = 160)
  c.fillStyle = theme.contribBg
  c.beginPath()
  c.roundRect(20, 142, 320, 160, 20)
  c.fill()

  c.save()
  c.fillStyle = theme.contribInk
  c.globalAlpha = 0.62
  setFont(c, "600", 8.5, monoFont)
  c.fillText(`${story.year} CONTRIBUTIONS`, 34, 163)
  c.restore()

  const totalText = story.total.toLocaleString("en-US")
  fitFont(c, totalText, "800", 44, 24, displayFont, 178)
  c.fillStyle = theme.contribInk
  c.fillText(totalText, 33, 206, 178)

  fitFont(c, story.bestMonth.name, "800", 16, 11, displayFont, 118)
  c.fillStyle = theme.contribInk
  c.textAlign = "right"
  c.fillText(story.bestMonth.name, 326, 187, 118)
  c.save()
  c.globalAlpha = 0.65
  setFont(c, "500", 8.5, monoFont)
  c.fillText(
    story.bestMonth.count > 0
      ? `peak month · ${story.bestMonth.count}`
      : "peak month",
    326,
    203
  )
  c.restore()
  c.textAlign = "left"

  // Panoramic 12-Month Bars (maxH = 54)
  const maxMonth = Math.max(1, ...story.months)
  const peakVal = Math.max(...story.months)
  const barBaseY = 276
  story.months.forEach((count, idx) => {
    const bx = 34 + idx * 24.8
    const bw = 19
    const isPeak = count > 0 && count === peakVal
    if (count === 0) {
      c.fillStyle = theme.contribBarMuted
      c.beginPath()
      c.roundRect(bx, barBaseY - 4, bw, 4, 2)
      c.fill()
    } else {
      const bh = Math.max(8, Math.round((54 * count) / maxMonth))
      c.fillStyle = isPeak ? theme.contribInk : theme.contribBarMuted
      c.beginPath()
      c.roundRect(bx, barBaseY - bh, bw, bh, Math.min(4.5, bh / 2))
      c.fill()
    }
    c.save()
    c.fillStyle = theme.contribInk
    c.globalAlpha = isPeak ? 1 : 0.52
    setFont(c, isPeak ? "700" : "500", 7.5, monoFont)
    c.textAlign = "center"
    c.fillText(MONTH_LETTERS[idx], bx + bw / 2, 291)
    c.restore()
  })
  c.textAlign = "left"

  // Row 3: Asymmetric Streak (Left) + Best Day & Single Peak (Right) (y = 310..448, h = 138)
  c.fillStyle = theme.streakBg
  c.beginPath()
  c.roundRect(20, 310, 182, 138, 18)
  c.fill()

  c.save()
  c.fillStyle = theme.streakInk
  c.globalAlpha = 0.65
  setFont(c, "600", 8.5, monoFont)
  c.fillText("LONGEST STREAK", 34, 330)
  c.restore()

  const streakStr = String(story.streak)
  const { width: streakW } = fitFont(
    c,
    streakStr,
    "800",
    44,
    24,
    displayFont,
    104
  )
  c.fillStyle = theme.streakInk
  c.fillText(streakStr, 33, 381, 104)

  c.save()
  c.fillStyle = theme.streakInk
  c.globalAlpha = 0.82
  setFont(c, "700", 13, displayFont)
  c.fillText(
    story.streak === 1 ? "day" : "days",
    33 + Math.min(streakW, 104) + 5,
    380
  )
  c.restore()

  const litPips = Math.min(7, story.streak)
  for (let i = 0; i < 7; i++) {
    c.fillStyle = i < litPips ? theme.streakInk : theme.streakPipMuted
    c.beginPath()
    c.roundRect(34 + i * 22.5, 400, 18.5, 13, 4)
    c.fill()
  }

  c.save()
  c.fillStyle = theme.streakInk
  c.globalAlpha = 0.78
  setFont(c, "600", 8.5, monoFont)
  c.fillText(`${story.weekendPct}% on weekends`, 34, 434)
  c.restore()

  // Right Top: Best Day (x = 210, y = 310, w = 130, h = 65)
  c.fillStyle = theme.dayBg
  c.beginPath()
  c.roundRect(210, 310, 130, 65, 16)
  c.fill()

  c.save()
  c.fillStyle = theme.dayInk
  c.globalAlpha = 0.64
  setFont(c, "600", 8, monoFont)
  c.fillText("BEST DAY", 222, 329)
  c.restore()

  fitFont(c, story.bestDay.full, "800", 18, 12, displayFont, 106)
  c.fillStyle = theme.dayInk
  c.fillText(story.bestDay.full, 222, 358, 106)

  // Right Bottom: Single-Day Peak (x = 210, y = 383, w = 130, h = 65)
  c.fillStyle = theme.peakBg
  c.beginPath()
  c.roundRect(210, 383, 130, 65, 16)
  c.fill()

  c.save()
  c.fillStyle = theme.peakInk
  c.globalAlpha = 0.72
  setFont(c, "600", 8, monoFont)
  c.fillText("SINGLE PEAK", 222, 402)
  c.restore()

  const peakCountStr = String(story.peakDay.count)
  fitFont(c, peakCountStr, "800", 20, 13, displayFont, 54)
  c.fillStyle = theme.peakInk
  c.fillText(peakCountStr, 222, 431, 54)

  c.save()
  c.fillStyle = theme.peakInk
  c.globalAlpha = 0.8
  setFont(c, "600", 9, monoFont)
  c.textAlign = "right"
  c.fillText(story.peakDay.label, 328, 430)
  c.restore()
  c.textAlign = "left"

  // Row 4: Full-Width 2026 Contribution Graph (y = 456..594, h = 138)
  c.fillStyle = theme.panelBg
  c.strokeStyle = theme.panelBorder
  c.lineWidth = 1
  c.beginPath()
  c.roundRect(20, 456, 320, 138, 18)
  c.fill()
  c.stroke()

  setFont(c, "600", 8.5, monoFont)
  c.fillStyle = theme.muted
  c.fillText(`${story.year} CONTRIBUTION GRAPH`, 34, 478)
  c.textAlign = "right"
  c.fillText(`${story.active} active days`, 326, 478)
  c.textAlign = "left"

  const cols = Math.max(
    1,
    Math.ceil((story.yearOffset + story.yearGrid.length) / 7)
  )
  const step = 292 / cols
  const cell = Math.max(2.8, step - 1.2)
  const maxDay = Math.max(1, ...story.yearGrid)

  story.yearGrid.forEach((count, i) => {
    const pos = story.yearOffset + i
    const col = Math.floor(pos / 7)
    const row = pos % 7
    let lvl = 0
    if (count > 0) {
      const q = Math.sqrt(count / maxDay)
      lvl = q >= 0.78 ? 4 : q >= 0.52 ? 3 : q >= 0.28 ? 2 : 1
    }
    c.fillStyle = theme.heat[lvl]
    c.beginPath()
    c.roundRect(34 + col * step, 496 + row * (step + 0.9), cell, cell + 0.6, 1.3)
    c.fill()
  })

  // Heatmap telemetry footer
  setFont(c, "500", 7.5, monoFont)
  const moreW = c.measureText("More").width
  const lessW = c.measureText("Less").width
  const rampW = 5 * 5.5 + 4 * 2
  const rampStartX = 326 - moreW - 4 - rampW
  c.fillStyle = theme.muted
  c.textAlign = "right"
  c.fillText("More", 326, 577)
  c.fillText("Less", rampStartX - 4, 577)
  c.textAlign = "left"

  for (let lvl = 0; lvl < 5; lvl++) {
    c.fillStyle = theme.heat[lvl]
    c.beginPath()
    c.roundRect(rampStartX + lvl * 7.5, 571.5, 5.5, 5.5, 1.2)
    c.fill()
  }

  const maxStatsW = Math.max(110, rampStartX - 4 - lessW - 8 - 34)
  setFont(c, "500", 8.5, monoFont)
  c.fillStyle = theme.muted
  c.fillText(
    `${story.dailyAverage.toFixed(1)}/day avg · ${story.stars} stars`,
    34,
    577,
    maxStatsW
  )

  drawFooter(c, demo ? "demo · card 1 of 2" : "card 1 of 2 · overview", theme, monoFont)
}

// CARD 2: Career Timeline & Expanded Languages
function drawCareerCard(
  c: CanvasRenderingContext2D,
  story: Story,
  demo: boolean,
  theme: WrappedTheme,
  displayFont: string,
  monoFont: string,
  avatarImg: HTMLImageElement | null
) {
  drawShell(c, theme)
  drawMasthead(
    c,
    story.joined ? `Since ${story.joined.joinedYear}` : `${story.year} Stack`,
    theme,
    displayFont,
    monoFont
  )

  // Row 1: Giant ON GITHUB SINCE Multi-Year Career Timeline (y = 54..264, h = 210)
  c.fillStyle = theme.timelineBg
  c.beginPath()
  c.roundRect(20, 54, 320, 210, 20)
  c.fill()

  c.save()
  c.fillStyle = theme.timelineInk
  c.globalAlpha = 0.64
  setFont(c, "600", 8.5, monoFont)
  c.fillText(story.joined ? "ON GITHUB SINCE" : "CAREER TIMELINE", 34, 75)
  c.restore()

  const estMain = story.joined ? story.joined.monthYear : String(story.year)
  const { width: estW } = fitFont(c, estMain, "800", 28, 18, displayFont, 152)
  c.fillStyle = theme.timelineInk
  c.fillText(estMain, 33, 108, 152)

  if (story.joined) {
    const yrsText =
      story.joined.years >= 1
        ? `${story.joined.years} ${story.joined.years === 1 ? "yr" : "yrs"}`
        : story.joined.ageLabel
    drawPill(
      c,
      yrsText,
      33 + Math.min(estW, 152) + 8,
      88,
      20,
      "rgba(0,0,0,0.14)",
      theme.timelineInk,
      monoFont,
      8.5,
      8
    )
    c.save()
    c.fillStyle = theme.timelineInk
    c.globalAlpha = 0.72
    setFont(c, "500", 8.5, monoFont)
    c.fillText(`@${story.handle} · ${story.joined.fullDate}`, 34, 126, 175)
    c.restore()
  } else {
    drawAvatar(c, avatarImg, story.handle, 286, 68, 40, 10, theme, displayFont)
  }

  // Right side: Career lifetime total + YoY
  const lifetimeStr = story.careerTotal.toLocaleString("en-US")
  fitFont(c, lifetimeStr, "800", 20, 13, displayFont, 108)
  c.fillStyle = theme.timelineInk
  c.textAlign = "right"
  c.fillText(lifetimeStr, 326, 94, 108)

  c.save()
  c.globalAlpha = 0.72
  setFont(c, "600", 8, monoFont)
  const yoyText =
    story.yoyDeltaPct !== null
      ? `${story.yoyDeltaPct >= 0 ? "+" : ""}${story.yoyDeltaPct}% YoY`
      : "lifetime"
  c.fillText(
    story.yearlyTotals.length >= 2 ? `lifetime · ${yoyText}` : `${story.year} total`,
    326,
    109
  )
  c.restore()
  c.textAlign = "left"

  // Timeline Bar Chart (multi-year if >=2 years, else 12-month 2026 bars)
  const barBaseY = 236
  const maxBarH = 76
  if (story.yearlyTotals.length >= 2) {
    const items = story.yearlyTotals
    const n = items.length
    const gap = n >= 9 ? 5 : 7
    const barW = (292 - gap * (n - 1)) / n
    const maxY = Math.max(1, ...items.map((d) => d.total))
    const peakY = Math.max(...items.map((d) => d.total))

    items.forEach((item, idx) => {
      const bx = 34 + idx * (barW + gap)
      const isNow = item.year === story.year
      const isPeak = item.total > 0 && item.total === peakY
      const bh =
        item.total === 0
          ? 5
          : Math.max(10, Math.round((maxBarH * item.total) / maxY))

      c.fillStyle = isNow || isPeak ? theme.timelineInk : theme.timelineBarMuted
      c.beginPath()
      c.roundRect(bx, barBaseY - bh, barW, bh, Math.min(5, barW / 2, bh / 2))
      c.fill()

      if (isNow || isPeak) {
        setFont(c, "700", 7.5, monoFont)
        c.fillStyle = theme.timelineInk
        c.textAlign = "center"
        c.fillText(formatCompact(item.total), bx + barW / 2, barBaseY - bh - 5)
      }

      c.save()
      c.fillStyle = theme.timelineInk
      c.globalAlpha = isNow ? 1 : 0.62
      setFont(c, isNow ? "700" : "500", 8, monoFont)
      c.textAlign = "center"
      c.fillText(`'${String(item.year).slice(2)}`, bx + barW / 2, 251)
      c.restore()
    })
    c.textAlign = "left"
  } else {
    const maxM = Math.max(1, ...story.months)
    const peakM = Math.max(...story.months)
    story.months.forEach((count, idx) => {
      const bx = 34 + idx * 24.8
      const bw = 19
      const isPeak = count > 0 && count === peakM
      const bh =
        count === 0 ? 5 : Math.max(10, Math.round((maxBarH * count) / maxM))
      c.fillStyle = isPeak ? theme.timelineInk : theme.timelineBarMuted
      c.beginPath()
      c.roundRect(bx, barBaseY - bh, bw, bh, Math.min(5, bh / 2))
      c.fill()

      c.save()
      c.fillStyle = theme.timelineInk
      c.globalAlpha = isPeak ? 1 : 0.58
      setFont(c, isPeak ? "700" : "500", 7.5, monoFont)
      c.textAlign = "center"
      c.fillText(MONTH_LETTERS[idx], bx + bw / 2, 251)
      c.restore()
    })
    c.textAlign = "left"
  }

  // Row 2: Expanded Languages Showcase (y = 272..484, h = 212)
  c.fillStyle = theme.panelBg
  c.strokeStyle = theme.panelBorder
  c.lineWidth = 1
  c.beginPath()
  c.roundRect(20, 272, 320, 212, 18)
  c.fill()
  c.stroke()

  setFont(c, "600", 8.5, monoFont)
  c.fillStyle = theme.muted
  c.fillText("TOP LANGUAGES", 34, 294)

  const repoMeta =
    story.languages.length > 0
      ? `${story.languages.length} ${story.languages.length === 1 ? "language" : "languages"}${story.publicRepos > 0 ? ` · ${story.publicRepos} repos` : ""}`
      : "No public repos"
  c.textAlign = "right"
  c.fillText(repoMeta, 326, 294)
  c.textAlign = "left"

  if (story.languages.length > 0) {
    // Stacked summary proportion bar
    c.save()
    c.beginPath()
    c.roundRect(34, 306, 292, 10, 5)
    c.clip()
    let cursorX = 34
    const nonZero = story.languages.filter((l) => l.percent > 0)
    const sliceList = nonZero.length > 0 ? nonZero : story.languages.slice(0, 1)
    sliceList.forEach((lang, idx) => {
      const remaining = 326 - cursorX
      const segW =
        idx === sliceList.length - 1
          ? remaining
          : Math.min(remaining, Math.max(5, Math.round((292 * lang.percent) / 100)))
      c.fillStyle = theme.langSwatches[idx % theme.langSwatches.length]
      c.fillRect(cursorX, 306, segW, 10)
      if (idx < sliceList.length - 1 && segW > 1.5) {
        c.fillStyle = theme.panelBg
        c.fillRect(cursorX + segW - 1.5, 306, 1.5, 10)
      }
      cursorX += segW
    })
    c.restore()

    // 5 spacious ranked horizontal rows (y = 336..470, step = 28)
    const rows = story.languages.slice(0, 5)
    const startY = 340
    const rowStep = 28
    rows.forEach((lang, idx) => {
      const ry = startY + idx * rowStep
      const swatch = theme.langSwatches[idx % theme.langSwatches.length]

      // Swatch dot
      c.fillStyle = swatch
      c.beginPath()
      c.roundRect(34, ry - 6.5, 8, 8, 2.5)
      c.fill()

      // Language name
      setFont(c, "600", 10.5, monoFont)
      c.fillStyle = theme.ink
      c.fillText(truncateText(c, lang.name, 94), 48, ry + 1)

      // Track + fill bar
      const trackX = 148
      const trackW = 136
      c.fillStyle = theme.trackBg
      c.beginPath()
      c.roundRect(trackX, ry - 6, trackW, 8, 4)
      c.fill()

      const fillW = Math.max(6, Math.round((trackW * lang.percent) / 100))
      c.fillStyle = swatch
      c.beginPath()
      c.roundRect(trackX, ry - 6, fillW, 8, 4)
      c.fill()

      // Percentage
      setFont(c, "600", 10, monoFont)
      c.fillStyle = theme.muted
      c.textAlign = "right"
      c.fillText(`${lang.percent}%`, 326, ry + 1)
      c.textAlign = "left"
    })
  } else {
    setFont(c, "500", 10.5, monoFont)
    c.fillStyle = theme.muted
    c.fillText("No public language breakdown available yet.", 34, 360)
  }

  // Row 3: 3-Column Career Highlights Strip (y = 492..594, h = 102)
  // Tile 1: Owned Stars (x = 20, w = 101)
  c.fillStyle = theme.contribBg
  c.beginPath()
  c.roundRect(20, 492, 101, 102, 16)
  c.fill()

  c.save()
  c.fillStyle = theme.contribInk
  c.globalAlpha = 0.64
  setFont(c, "600", 8, monoFont)
  c.fillText("STARS", 32, 512)
  c.restore()

  const starsVal = formatCompact(story.stars)
  fitFont(c, starsVal, "800", 26, 15, displayFont, 77)
  c.fillStyle = theme.contribInk
  c.fillText(starsVal, 31, 558, 77)

  c.save()
  c.fillStyle = theme.contribInk
  c.globalAlpha = 0.7
  setFont(c, "500", 8, monoFont)
  c.fillText("earned", 32, 578)
  c.restore()

  // Tile 2: Public Repos (x = 129, w = 102)
  c.fillStyle = theme.streakBg
  c.beginPath()
  c.roundRect(129, 492, 102, 102, 16)
  c.fill()

  c.save()
  c.fillStyle = theme.streakInk
  c.globalAlpha = 0.65
  setFont(c, "600", 8, monoFont)
  c.fillText("REPOS", 141, 512)
  c.restore()

  const reposVal = formatCompact(story.publicRepos)
  fitFont(c, reposVal, "800", 26, 15, displayFont, 78)
  c.fillStyle = theme.streakInk
  c.fillText(reposVal, 140, 558, 78)

  c.save()
  c.fillStyle = theme.streakInk
  c.globalAlpha = 0.72
  setFont(c, "500", 8, monoFont)
  c.fillText("public", 141, 578)
  c.restore()

  // Tile 3: Peak Year (x = 239, w = 101)
  c.fillStyle = theme.dayBg
  c.beginPath()
  c.roundRect(239, 492, 101, 102, 16)
  c.fill()

  c.save()
  c.fillStyle = theme.dayInk
  c.globalAlpha = 0.65
  setFont(c, "600", 8, monoFont)
  c.fillText("PEAK YEAR", 251, 512)
  c.restore()

  const peakYrStr = String(story.peakYear.year)
  fitFont(c, peakYrStr, "800", 24, 15, displayFont, 77)
  c.fillStyle = theme.dayInk
  c.fillText(peakYrStr, 250, 558, 77)

  c.save()
  c.fillStyle = theme.dayInk
  c.globalAlpha = 0.72
  setFont(c, "500", 8, monoFont)
  c.fillText(`${formatCompact(story.peakYear.total)} contribs`, 251, 578, 77)
  c.restore()

  drawFooter(
    c,
    demo ? "demo · card 2 of 2" : "card 2 of 2 · career & stack",
    theme,
    monoFont
  )
}

// Logical 360 × 640 artwork; playback and exports scale the same composition.
export function paint(
  canvas: HTMLCanvasElement,
  story: Story,
  time: number,
  demo: boolean,
  palette = 0,
  avatarImg: HTMLImageElement | null = null,
  screen: SummaryScreen = "overview"
) {
  const c = canvas.getContext("2d")
  if (!c) return

  c.setTransform(canvas.width / 360, 0, 0, canvas.height / 640, 0, 0)
  const theme = themes[palette] ?? themes[0]

  const styles = getComputedStyle(canvas)
  const displayFont =
    styles.getPropertyValue("--font-display").trim() ||
    styles.getPropertyValue("--font-sans").trim() ||
    "sans-serif"
  const monoFont =
    styles.getPropertyValue("--font-mono").trim() || "monospace"

  if (time >= beats[4]) {
    if (screen === "career") {
      drawCareerCard(c, story, demo, theme, displayFont, monoFont, avatarImg)
    } else {
      drawOverviewCard(c, story, demo, theme, displayFont, monoFont, avatarImg)
    }
    const elapsed = time - beats[4]
    if (elapsed < 0.42) {
      const wipe = ease(elapsed / 0.42)
      c.fillStyle = theme.timelineBg
      c.fillRect(360 * wipe, 0, 360 * (1 - wipe), 640)
    }
    return
  }

  const scene =
    time < beats[1] ? 0 : time < beats[2] ? 1 : time < beats[3] ? 2 : 3
  const t = time - beats[scene]
  const intro = ease(t / 0.5)

  drawShell(c, theme)
  drawMasthead(c, String(story.year), theme, displayFont, monoFont)

  c.save()
  c.translate((1 - intro) * 24, (1 - intro) * 12)

  if (scene === 0) {
    drawAvatar(c, avatarImg, story.handle, 24, 96, 78, 18, theme, displayFont)
    const handleStr = "@" + story.handle
    fitFont(c, handleStr, "800", 28, 16, displayFont, 312)
    c.fillStyle = theme.ink
    c.fillText(truncateText(c, handleStr, 312), 24, 214)

    setFont(c, "600", 11, monoFont)
    c.fillStyle = theme.accentText
    c.fillText(`${story.archetype} · ${story.cadencePersona}`, 24, 240)

    c.fillStyle = theme.timelineBg
    c.beginPath()
    c.roundRect(24, 276, 312, 260, 22)
    c.fill()

    c.save()
    c.fillStyle = theme.timelineInk
    c.globalAlpha = 0.65
    setFont(c, "600", 9.5, monoFont)
    c.fillText(story.joined ? "ON GITHUB SINCE" : "YEAR IN CODE", 42, 306)
    c.restore()

    const bigSince = story.joined ? story.joined.monthYear : String(story.year)
    fitFont(c, bigSince, "800", 40, 24, displayFont, 276)
    c.fillStyle = theme.timelineInk
    c.fillText(bigSince, 40, 358, 276)

    c.save()
    c.fillStyle = theme.timelineInk
    c.globalAlpha = 0.78
    setFont(c, "600", 10.5, monoFont)
    c.fillText(
      story.joined
        ? `${story.joined.ageLabel} · ${story.careerTotal.toLocaleString("en-US")} lifetime contribs`
        : `${story.total.toLocaleString("en-US")} contributions`,
      42,
      386
    )
    c.restore()

    if (story.yearlyTotals.length >= 2) {
      const items = story.yearlyTotals
      const n = items.length
      const gap = 5
      const barW = (276 - gap * (n - 1)) / n
      const maxY = Math.max(1, ...items.map((d) => d.total))
      const rise = ease(t / 0.9)
      items.forEach((item, idx) => {
        const bx = 42 + idx * (barW + gap)
        const bh = Math.max(8, Math.round(((92 * item.total) / maxY) * rise))
        const isNow = item.year === story.year
        c.fillStyle = isNow ? theme.timelineInk : theme.timelineBarMuted
        c.beginPath()
        c.roundRect(bx, 504 - bh, barW, bh, Math.min(5, barW / 2))
        c.fill()
        c.save()
        c.fillStyle = theme.timelineInk
        c.globalAlpha = isNow ? 1 : 0.6
        setFont(c, "600", 7.5, monoFont)
        c.textAlign = "center"
        c.fillText(`'${String(item.year).slice(2)}`, bx + barW / 2, 520)
        c.restore()
      })
      c.textAlign = "left"
    }
  } else if (scene === 1) {
    c.fillStyle = theme.contribBg
    c.beginPath()
    c.roundRect(20, 74, 320, 492, 24)
    c.fill()

    c.save()
    c.fillStyle = theme.contribInk
    c.globalAlpha = 0.64
    setFont(c, "600", 10, monoFont)
    c.fillText(`${story.year} CONTRIBUTIONS`, 38, 110)
    c.restore()

    const animatedTotal = Math.round(story.total * ease(t / 1.1)).toLocaleString(
      "en-US"
    )
    fitFont(c, animatedTotal, "800", 68, 32, displayFont, 284)
    c.fillStyle = theme.contribInk
    c.fillText(animatedTotal, 36, 188, 284)

    c.save()
    c.fillStyle = theme.contribInk
    c.globalAlpha = 0.72
    setFont(c, "500", 11, monoFont)
    c.fillText(
      `Single peak: ${story.peakDay.count} on ${story.peakDay.label}`,
      38,
      218
    )
    c.restore()

    const barRise = ease(t / 0.95)
    const maxMonth = Math.max(1, ...story.months)
    const peakVal = Math.max(...story.months)
    const barBaseY = 432
    story.months.forEach((count, idx) => {
      const bx = 38 + idx * 24
      const bw = 18
      if (count === 0) {
        c.fillStyle = theme.contribBarMuted
        c.beginPath()
        c.roundRect(bx, barBaseY - 4, bw, 4, 2)
        c.fill()
        return
      }
      const bh = Math.max(10, Math.round(((150 * count) / maxMonth) * barRise))
      c.fillStyle = count === peakVal ? theme.contribInk : theme.contribBarMuted
      c.beginPath()
      c.roundRect(bx, barBaseY - bh, bw, bh, Math.min(5, bh / 2))
      c.fill()
    })

    c.save()
    c.fillStyle = theme.contribInk
    c.globalAlpha = 0.64
    setFont(c, "600", 9.5, monoFont)
    c.fillText("PEAK MONTH", 38, 490)
    c.restore()

    fitFont(c, story.bestMonth.name, "800", 26, 16, displayFont, 284)
    c.fillStyle = theme.contribInk
    c.fillText(story.bestMonth.name, 38, 526, 284)
  } else if (scene === 2) {
    c.fillStyle = theme.streakBg
    c.beginPath()
    c.roundRect(20, 74, 320, 492, 24)
    c.fill()

    c.save()
    c.fillStyle = theme.streakInk
    c.globalAlpha = 0.66
    setFont(c, "600", 10, monoFont)
    c.fillText("LONGEST STREAK", 38, 110)
    c.restore()

    const animatedStreak = String(Math.round(story.streak * ease(t / 0.9)))
    fitFont(c, animatedStreak, "800", 88, 42, displayFont, 284)
    c.fillStyle = theme.streakInk
    c.fillText(animatedStreak, 36, 214, 284)

    c.save()
    c.fillStyle = theme.streakInk
    c.globalAlpha = 0.8
    setFont(c, "700", 18, displayFont)
    c.fillText(
      story.streak === 1 ? "day in a row" : "days in a row",
      38,
      250
    )
    c.restore()

    const lit = Math.min(7, story.streak)
    const pipStep = ease(t / 1.0) * 7
    for (let i = 0; i < 7; i++) {
      const on = i < lit && i <= pipStep
      c.fillStyle = on ? theme.streakInk : theme.streakPipMuted
      c.beginPath()
      c.roundRect(38 + i * 41, 318, 34, 48, 9)
      c.fill()
    }

    c.save()
    c.fillStyle = theme.streakInk
    c.globalAlpha = 0.68
    setFont(c, "600", 9.5, monoFont)
    c.fillText("CADENCE", 38, 488)
    c.restore()

    fitFont(
      c,
      `${story.bestDay.full} · ${story.weekendPct}% wknd`,
      "800",
      22,
      14,
      displayFont,
      284
    )
    c.fillStyle = theme.streakInk
    c.fillText(
      `${story.bestDay.full} · ${story.weekendPct}% wknd`,
      38,
      522,
      284
    )
  } else {
    // Scene 3: Expanded Languages + Archetype
    c.fillStyle = theme.panelBg
    c.strokeStyle = theme.panelBorder
    c.lineWidth = 1
    c.beginPath()
    c.roundRect(20, 78, 320, 290, 22)
    c.fill()
    c.stroke()

    setFont(c, "600", 9.5, monoFont)
    c.fillStyle = theme.muted
    c.fillText("TOP LANGUAGES", 38, 110)

    const rows = story.languages.slice(0, 5)
    const rise = ease(t / 0.9)
    rows.forEach((lang, idx) => {
      const ry = 152 + idx * 42
      const swatch = theme.langSwatches[idx % theme.langSwatches.length]
      c.fillStyle = swatch
      c.beginPath()
      c.roundRect(38, ry - 7, 9, 9, 3)
      c.fill()
      setFont(c, "600", 11.5, monoFont)
      c.fillStyle = theme.ink
      c.fillText(truncateText(c, lang.name, 96), 54, ry + 1)

      c.fillStyle = theme.trackBg
      c.beginPath()
      c.roundRect(156, ry - 6.5, 126, 9, 4.5)
      c.fill()
      const fw = Math.max(6, Math.round(((126 * lang.percent) / 100) * rise))
      c.fillStyle = swatch
      c.beginPath()
      c.roundRect(156, ry - 6.5, fw, 9, 4.5)
      c.fill()

      setFont(c, "600", 10.5, monoFont)
      c.fillStyle = theme.muted
      c.textAlign = "right"
      c.fillText(`${lang.percent}%`, 322, ry + 1)
      c.textAlign = "left"
    })

    c.fillStyle = theme.dayBg
    c.beginPath()
    c.roundRect(20, 386, 320, 152, 22)
    c.fill()

    c.save()
    c.fillStyle = theme.dayInk
    c.globalAlpha = 0.65
    setFont(c, "600", 9.5, monoFont)
    c.fillText("FIGHTER ARCHETYPE", 38, 418)
    c.restore()

    fitFont(c, story.archetype, "800", 30, 18, displayFont, 284)
    c.fillStyle = theme.dayInk
    c.fillText(story.archetype, 38, 474, 284)

    c.save()
    c.fillStyle = theme.dayInk
    c.globalAlpha = 0.72
    setFont(c, "600", 10, monoFont)
    c.fillText(
      `${story.stars} stars · ${story.publicRepos} public repos`,
      38,
      512
    )
    c.restore()
  }
  c.restore()

  drawFooter(c, demo ? "demo story" : `wrapped ${story.year}`, theme, monoFont)

  if (scene > 0 && t < 0.28) {
    const wipe = ease(t / 0.28)
    c.fillStyle = theme.timelineBg
    c.fillRect(360 * wipe, 0, 360 * (1 - wipe), 640)
  }
}
