"use client"

import Link from "next/link"
import { gsap } from "gsap"
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Swords,
} from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { trackStatEvent } from "@/lib/stats-client"
import {
  beats,
  duration,
  paint,
  summaryScreens,
  themes,
  type SummaryScreen,
} from "./artwork"
import type { Story } from "./story"
import s from "./wrapped.module.css"

function nativeFormat() {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  )
    return ""
  return (
    ["video/mp4;codecs=avc1.42E01E", "video/mp4"].find((type) =>
      MediaRecorder.isTypeSupported(type)
    ) ?? ""
  )
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

function chapterAt(time: number) {
  if (time < beats[1]) return 0
  if (time < beats[2]) return 1
  if (time < beats[3]) return 2
  if (time < beats[4]) return 3
  return 4
}

function loadAvatar(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

async function ensureCanvasFonts(surface: HTMLCanvasElement) {
  const styles = getComputedStyle(surface)
  const display = styles.getPropertyValue("--font-display").trim()
  const mono = styles.getPropertyValue("--font-mono").trim()
  const loads: Array<Promise<unknown>> = [document.fonts.ready]
  if (display) {
    loads.push(
      document.fonts.load(`600 16px ${display}`).catch(() => {}),
      document.fonts.load(`700 20px ${display}`).catch(() => {}),
      document.fonts.load(`800 36px ${display}`).catch(() => {})
    )
  }
  if (mono) {
    loads.push(
      document.fonts.load(`500 10px ${mono}`).catch(() => {}),
      document.fonts.load(`600 10px ${mono}`).catch(() => {}),
      document.fonts.load(`700 10px ${mono}`).catch(() => {})
    )
  }
  await Promise.all(loads)
}

export function Player({
  story,
  demo,
  dedicated = false,
}: {
  story: Story
  demo: boolean
  dedicated?: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const avatarRef = useRef<HTMLImageElement | null>(null)
  const timeline = useRef<gsap.core.Timeline | null>(null)
  const recordTimeline = useRef<gsap.core.Timeline | null>(null)
  const recording = useRef<MediaRecorder | null>(null)
  const captureSurface = useRef<HTMLCanvasElement | null>(null)
  const url = useRef("")
  const captureSeq = useRef(0)

  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [picking, setPicking] = useState(!dedicated)
  const [screen, setScreen] = useState<SummaryScreen>("overview")
  const [palette, setPalette] = useState(0)
  const [format, setFormat] = useState("")
  const [busy, setBusy] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [video, setVideo] = useState("")
  const [notice, setNotice] = useState("")
  const [chapter, setChapter] = useState(dedicated ? 0 : 4)
  const [file, setFile] = useState<File | null>(null)

  const screenRef = useRef<SummaryScreen>(screen)
  const paletteRef = useRef(palette)
  const activeTheme = themes[palette] ?? themes[0]
  const fileBase = [
    "allegedly-wrapped",
    story.handle,
    story.year,
    screen,
    slugify(activeTheme.name),
  ].join("-")

  const stopRecording = useCallback((nextNotice = "") => {
    captureSeq.current += 1
    recordTimeline.current?.kill()
    recordTimeline.current = null
    const rec = recording.current
    recording.current = null
    if (rec) {
      if (rec.state !== "inactive") rec.stop()
      rec.stream.getTracks().forEach((track) => track.stop())
    }
    captureSurface.current?.remove()
    captureSurface.current = null
    setBusy(false)
    setElapsed(0)
    if (nextNotice) setNotice(nextNotice)
  }, [])

  const clearClip = useCallback(() => {
    if (recording.current || recordTimeline.current) stopRecording()
    else captureSeq.current += 1
    if (url.current) {
      URL.revokeObjectURL(url.current)
      url.current = ""
    }
    setVideo("")
    setFile(null)
    setNotice("")
  }, [stopRecording])

  const selectScreen = useCallback(
    (next: SummaryScreen) => {
      if (next === screenRef.current) return
      screenRef.current = next
      setScreen(next)
      clearClip()
      if (canvas.current && ready && !playing) {
        const at = picking ? duration : timeline.current?.time() ?? duration
        paint(
          canvas.current,
          story,
          at,
          demo,
          paletteRef.current,
          avatarRef.current,
          next
        )
      }
    },
    [clearClip, demo, picking, playing, ready, story]
  )

  const selectPalette = useCallback(
    (next: number) => {
      const normalized = ((next % themes.length) + themes.length) % themes.length
      if (normalized === paletteRef.current) return
      paletteRef.current = normalized
      setPalette(normalized)
      clearClip()
      if (canvas.current && ready && !playing) {
        const at = picking ? duration : timeline.current?.time() ?? duration
        paint(
          canvas.current,
          story,
          at,
          demo,
          normalized,
          avatarRef.current,
          screenRef.current
        )
      }
    },
    [clearClip, demo, picking, playing, ready, story]
  )

  useEffect(() => {
    if (demo) return
    trackStatEvent("wrap", `${story.handle.toLowerCase()}:${story.year}`)
  }, [demo, story.handle, story.year])

  useEffect(() => {
    const surface = canvas.current!
    let disposed = false
    const clock = { time: 0 }

    const tl = gsap.timeline({
      paused: true,
      onUpdate() {
        paint(
          surface,
          story,
          clock.time,
          demo,
          paletteRef.current,
          avatarRef.current,
          screenRef.current
        )
        setChapter(chapterAt(clock.time))
      },
      onComplete() {
        setPlaying(false)
        setChapter(4)
        setPicking(true)
        paint(
          surface,
          story,
          duration,
          demo,
          paletteRef.current,
          avatarRef.current,
          screenRef.current
        )
      },
    })
    tl.to(clock, { time: duration, duration, ease: "none" })
    timeline.current = tl

    paint(
      surface,
      story,
      dedicated ? 0.5 : duration,
      demo,
      paletteRef.current,
      avatarRef.current,
      screenRef.current
    )

    Promise.all([
      ensureCanvasFonts(surface),
      loadAvatar(story.avatarDataUrl),
    ]).then(([, img]) => {
      if (disposed) return
      avatarRef.current = img
      setReady(true)
      setFormat(nativeFormat())

      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
      if (dedicated && !reduced) {
        tl.restart()
        setPlaying(true)
        setPicking(false)
      } else {
        tl.pause(duration, false)
        setPlaying(false)
        setChapter(4)
        setPicking(true)
        paint(
          surface,
          story,
          duration,
          demo,
          paletteRef.current,
          img,
          screenRef.current
        )
      }
    })

    function interrupt() {
      if (!document.hidden) return
      tl.pause()
      setPlaying(false)
      if (recording.current || recordTimeline.current) {
        stopRecording("Recording interrupted. Tap Make video to try again.")
      }
    }

    document.addEventListener("visibilitychange", interrupt)
    return () => {
      disposed = true
      tl.kill()
      document.removeEventListener("visibilitychange", interrupt)
      stopRecording()
      URL.revokeObjectURL(url.current)
      url.current = ""
    }
  }, [story, demo, dedicated, stopRecording])

  useEffect(() => {
    if (!ready || !picking || !canvas.current) return
    paint(
      canvas.current,
      story,
      duration,
      demo,
      palette,
      avatarRef.current,
      screen
    )
  }, [ready, picking, palette, screen, story, demo])

  useEffect(() => {
    if (!picking) return
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault()
        selectPalette(paletteRef.current - 1)
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        selectPalette(paletteRef.current + 1)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [picking, selectPalette])

  function openCard() {
    if (!ready) return
    timeline.current?.pause(duration, false)
    setPlaying(false)
    setChapter(4)
    setPicking(true)
    if (canvas.current) {
      paint(
        canvas.current,
        story,
        duration,
        demo,
        palette,
        avatarRef.current,
        screen
      )
    }
  }

  function replayStory() {
    if (!ready || !timeline.current) return
    setPicking(false)
    setChapter(0)
    timeline.current.restart()
    setPlaying(true)
  }

  function makeVideo() {
    if (busy || recording.current || !format || !canvas.current || !ready) return
    const targetPalette = paletteRef.current
    const targetScreen = screenRef.current
    const captureId = ++captureSeq.current
    let stream: MediaStream | undefined
    const offscreen = document.createElement("canvas")
    offscreen.width = 720
    offscreen.height = 1280
    offscreen.hidden = true
    canvas.current.parentElement!.appendChild(offscreen)
    captureSurface.current = offscreen

    try {
      paint(
        offscreen,
        story,
        0,
        demo,
        targetPalette,
        avatarRef.current,
        targetScreen
      )
      stream = offscreen.captureStream(30)
      const rec = new MediaRecorder(stream, { mimeType: format })
      const chunks: Blob[] = []
      recording.current = rec
      const recClock = { time: 0 }
      const recTl = gsap.timeline({
        paused: true,
        onUpdate() {
          if (captureSeq.current !== captureId) return
          paint(
            offscreen,
            story,
            recClock.time,
            demo,
            targetPalette,
            avatarRef.current,
            targetScreen
          )
          setElapsed(Math.min(duration, Math.floor(recClock.time)))
        },
        onComplete() {
          if (captureSeq.current !== captureId) return
          paint(
            offscreen,
            story,
            duration,
            demo,
            targetPalette,
            avatarRef.current,
            targetScreen
          )
          setElapsed(duration)
          if (rec.state === "recording") rec.stop()
        },
      })
      recTl.to(recClock, { time: duration, duration, ease: "none" })
      recordTimeline.current = recTl

      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onerror = () => {
        recTl.kill()
        if (recordTimeline.current === recTl) recordTimeline.current = null
        rec.stream.getTracks().forEach((track) => track.stop())
        offscreen.remove()
        if (captureSurface.current === offscreen) captureSurface.current = null
        if (recording.current === rec) recording.current = null
        if (captureSeq.current !== captureId) return
        setBusy(false)
        setElapsed(0)
        setNotice("Video recording failed. Retry or save your PNG.")
      }
      rec.onstop = () => {
        recTl.kill()
        if (recordTimeline.current === recTl) recordTimeline.current = null
        rec.stream.getTracks().forEach((track) => track.stop())
        offscreen.remove()
        if (captureSurface.current === offscreen) captureSurface.current = null
        const activeCapture =
          recording.current === rec &&
          captureSeq.current === captureId &&
          targetPalette === paletteRef.current &&
          targetScreen === screenRef.current
        if (recording.current === rec) recording.current = null
        if (!activeCapture) return
        setBusy(false)
        setElapsed(0)
        const targetBase = [
          "allegedly-wrapped",
          story.handle,
          story.year,
          targetScreen,
          slugify((themes[targetPalette] ?? themes[0]).name),
        ].join("-")
        const clip = new File(chunks, targetBase + ".mp4", {
          type: rec.mimeType.split(";")[0],
        })
        if (!clip.size) {
          setNotice("The video was empty. Please retry.")
          return
        }
        URL.revokeObjectURL(url.current)
        url.current = URL.createObjectURL(clip)
        setVideo(url.current)
        setFile(clip)
        setNotice("Your video is ready.")
      }
      rec.start()
      setBusy(true)
      setElapsed(0)
      setNotice("Recording your replay. Keep this tab open.")
      recTl.restart()
    } catch {
      recordTimeline.current?.kill()
      recordTimeline.current = null
      stream?.getTracks().forEach((track) => track.stop())
      offscreen.remove()
      if (captureSurface.current === offscreen) captureSurface.current = null
      recording.current = null
      setBusy(false)
      setElapsed(0)
      setNotice(
        "This device couldn’t record video. You can still save the PNG cards."
      )
    }
  }

  function savePng(targetScreen: SummaryScreen = screen) {
    if (!canvas.current) return
    const surface = document.createElement("canvas")
    surface.width = 1080
    surface.height = 1920
    canvas.current.parentElement!.appendChild(surface)
    surface.hidden = true
    paint(
      surface,
      story,
      duration,
      demo,
      palette,
      avatarRef.current,
      targetScreen
    )
    surface.remove()
    surface.toBlob((blob) => {
      if (!blob) {
        setNotice("Couldn’t create the PNG. Try again.")
        return
      }
      const href = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = href
      a.download = [
        "allegedly-wrapped",
        story.handle,
        story.year,
        targetScreen,
        slugify(activeTheme.name),
      ].join("-") + ".png"
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(href), 30000)
    }, "image/png")
  }

  const backHref = demo
    ? "/wrapped"
    : "/wrapped?handle=" + encodeURIComponent(story.handle)

  return (
    <section
      className={dedicated ? s.stagePlayer : s.player}
      aria-label={demo ? "Sample Allegedly-wrapped card" : "Your Allegedly-wrapped cards"}
    >
      {dedicated && (
        <header className={s.topbar}>
          <Link href={backHref} className={s.back}>
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Back</span>
          </Link>
          <span className={s.meta}>
            @{story.handle} / {story.year}
          </span>
        </header>
      )}

      <div className={s.frame}>
        <canvas
          ref={canvas}
          width={720}
          height={1280}
          role="img"
          aria-label={`Allegedly-wrapped for @${story.handle}, ${story.year}. ${story.total} contributions, longest streak ${story.streak} days, best month ${story.bestMonth.name}, best day ${story.bestDay.full}, ${story.stars} stars, archetype ${story.archetype}${story.joined ? `, on GitHub since ${story.joined.monthYear}` : ""}. Showing ${screen === "overview" ? "Card 1 Overview" : "Card 2 Career and Stack"}, ${activeTheme.name} theme.`}
        />
        {!picking && (
          <>
            <div className={s.steps}>
              {["Since", "Output", "Streak", "Stack", "Card"].map(
                (label, i) => (
                  <button
                    disabled={!ready}
                    key={label}
                    aria-label={"Show " + label}
                    aria-current={chapter === i ? "step" : undefined}
                    onClick={() => {
                      const seekAt = i === 4 ? duration : beats[i] + 1.15
                      timeline.current?.pause(seekAt, false)
                      setPlaying(false)
                      setChapter(i)
                      if (canvas.current) {
                        paint(
                          canvas.current,
                          story,
                          seekAt,
                          demo,
                          palette,
                          avatarRef.current,
                          screen
                        )
                      }
                    }}
                  />
                )
              )}
            </div>
            <button
              type="button"
              className={s.play}
              disabled={!ready}
              onClick={() => {
                const tl = timeline.current!
                if (playing) tl.pause()
                else if (tl.progress() === 1) tl.restart()
                else tl.play()
                setPlaying(!playing)
              }}
            >
              {playing ? (
                <>
                  <Pause size={12} strokeWidth={2} aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play size={12} strokeWidth={2} aria-hidden="true" />
                  <span>{chapter === 4 ? "Replay" : "Play"}</span>
                </>
              )}
            </button>
          </>
        )}
      </div>

      {!picking && (
        <div className={s.replayBar}>
          <button
            type="button"
            className={s.primaryBtn}
            disabled={!ready}
            onClick={openCard}
          >
            <span>{dedicated ? "Skip to cards" : "Show cards"}</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      {picking && (
        <div className={s.picker} aria-label="Summary cards, themes, and export">
          <div className={s.screenTabs} role="tablist" aria-label="Summary card">
            {summaryScreens.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                className={s.screenTab}
                aria-selected={screen === item.id}
                onClick={() => selectScreen(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className={s.carousel}>
            <button
              type="button"
              className={s.navDotBtn}
              aria-label="Previous theme"
              onClick={() => selectPalette(palette - 1)}
            >
              <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <div className={s.dots} role="tablist" aria-label="Theme slides">
              {themes.map((theme, i) => (
                <button
                  key={theme.name}
                  type="button"
                  role="tab"
                  className={s.dot}
                  aria-label={`${theme.name} theme`}
                  aria-selected={palette === i}
                  onClick={() => selectPalette(i)}
                />
              ))}
            </div>
            <button
              type="button"
              className={s.navDotBtn}
              aria-label="Next theme"
              onClick={() => selectPalette(palette + 1)}
            >
              <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className={s.swatches} role="group" aria-label="Color palette">
            {themes.map((theme, i) => (
              <button
                key={theme.name}
                type="button"
                className={s.swatch}
                aria-label={theme.name + " palette"}
                aria-pressed={palette === i}
                onClick={() => selectPalette(i)}
              >
                <span
                  className={s.chip}
                  style={{ background: theme.bg }}
                  aria-hidden="true"
                >
                  {theme.swatchDots.map((dotColor, idx) => (
                    <i key={idx} style={{ background: dotColor }} />
                  ))}
                </span>
                <span>{theme.name}</span>
              </button>
            ))}
          </div>

          {dedicated ? (
            <>
              <div className={s.actions}>
                <button
                  type="button"
                  className={s.primaryBtn}
                  disabled={!ready}
                  onClick={() => savePng(screen)}
                >
                  <Download size={15} strokeWidth={2} aria-hidden="true" />
                  <span>
                    Save {screen === "overview" ? "Card 1" : "Card 2"} PNG
                  </span>
                </button>
                {video ? (
                  <a
                    className={s.primaryBtn}
                    href={video}
                    download={fileBase + ".mp4"}
                  >
                    <Download size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Save video</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    className={s.secondaryBtn}
                    disabled={!ready || !format || busy}
                    onClick={makeVideo}
                  >
                    <Film size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {busy ? `Recording ${elapsed}s / ${duration}s` : "Make video"}
                    </span>
                  </button>
                )}
                {file &&
                  typeof navigator.canShare === "function" &&
                  navigator.canShare({ files: [file] }) && (
                    <button
                      type="button"
                      className={s.secondaryBtn}
                      onClick={async () => {
                        try {
                          await navigator.share({ files: [file] })
                        } catch (e) {
                          if (!(e instanceof Error && e.name === "AbortError"))
                            setNotice("Use Save video to download the clip.")
                        }
                      }}
                    >
                      <Share2 size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>Share</span>
                    </button>
                  )}
                <button
                  type="button"
                  className={s.secondaryBtn}
                  disabled={!ready}
                  onClick={replayStory}
                >
                  <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Replay</span>
                </button>
                {!demo && (
                  <Link
                    href={"/?left=" + encodeURIComponent(story.handle)}
                    className={s.secondaryBtn}
                  >
                    <Swords size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Battle @{story.handle}</span>
                  </Link>
                )}
              </div>
              <p className={s.status} role="status">
                {notice ||
                  (ready && !format
                    ? "Switch between Card 1 and Card 2 above to save both PNGs."
                    : "")}
              </p>
            </>
          ) : (
            <div className={s.demoActions}>
              <button
                type="button"
                className={s.secondaryBtn}
                disabled={!ready}
                onClick={replayStory}
              >
                <Play size={14} strokeWidth={2} aria-hidden="true" />
                <span>Play story</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
