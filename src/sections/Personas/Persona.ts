import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

const carousel = document.querySelector<HTMLElement>('.personas-carousel')
const track = carousel?.querySelector<HTMLElement>('[data-personas-track]')
const slides = track ? [...track.querySelectorAll<HTMLElement>('.personas-slide')] : []
const controls = carousel?.querySelector<HTMLElement>('.personas-controls')
const previousButton = controls?.querySelector<HTMLButtonElement>('[data-direction="previous"]')
const nextButton = controls?.querySelector<HTMLButtonElement>('[data-direction="next"]')
const statusElement = carousel?.querySelector<HTMLElement>('.personas-status')
const stage = carousel?.querySelector<HTMLElement>('.personas-stage')
const intro = stage?.querySelector<HTMLElement>('.personas-intro')
const badges = slides.map((slide) => slide.querySelector<HTMLElement>('[data-lanyard-badge]'))
const details = stage ? [...stage.querySelectorAll<HTMLElement>('[data-personas-detail]')] : []
const hero = document.querySelector<HTMLElement>('.hero')
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')

let lenisCleanup: (() => void) | undefined

if (carousel && !motionPreference.matches) {
  const lenis = new Lenis({
    anchors: true,
    autoRaf: false,
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: false,
  })
  const updateScrollTrigger = () => ScrollTrigger.update()
  const raf = (time: number) => lenis.raf(time * 1000)
  const handleIntroComplete = () => {
    lenis.start()
    ScrollTrigger.refresh()
  }
  const handleMotionPreferenceChange = () => {
    if (motionPreference.matches) lenis.stop()
    else lenis.start()
  }

  lenis.on('scroll', updateScrollTrigger)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)
  hero?.addEventListener('hero:intro-complete', handleIntroComplete)
  motionPreference.addEventListener('change', handleMotionPreferenceChange)
  lenis.start()

  lenisCleanup = () => {
    hero?.removeEventListener('hero:intro-complete', handleIntroComplete)
    motionPreference.removeEventListener('change', handleMotionPreferenceChange)
    lenis.off('scroll', updateScrollTrigger)
    gsap.ticker.remove(raf)
    gsap.ticker.lagSmoothing(500, 33)
    lenis.destroy()
  }
}

if (lenisCleanup) {
  document.addEventListener('astro:before-swap', lenisCleanup, { once: true })
}

if (carousel && stage && intro && track && slides.length > 1) {
  const media = gsap.matchMedia()
  media.add('(prefers-reduced-motion: no-preference)', () => {
    carousel.classList.add('has-personas-sequence')
    const sequence = gsap.timeline({ paused: true })
    const compactLayout = () => stage.clientWidth < 64 * 16
    const compactSideBySide = () => compactLayout() && stage.clientWidth > stage.clientHeight * 1.15
    const tabletLayout = () => compactLayout() && !compactSideBySide() && stage.clientWidth >= 600
    const phonePortraitLayout = () =>
      compactLayout() && !compactSideBySide() && stage.clientWidth < 600
    const compactScale = () => {
      if (tabletLayout()) return 1.35
      if (phonePortraitLayout()) return 0.85
      const height = Math.max(1, stage.clientHeight)
      const widthScale = gsap.utils.clamp(
        0.68,
        1,
        0.68 + ((stage.clientWidth - 390) * 0.32) / 378,
      )
      const heightScale = gsap.utils.clamp(0.68, 1, (height - 80) / height)
      return Math.min(widthScale, heightScale)
    }
    const layoutScale = () => compactLayout() ? compactScale() : 1
    const layoutY = () => {
      if (!compactLayout() || compactSideBySide()) return 0
      if (tabletLayout()) return -Math.min(150, stage.clientHeight * 0.19)
      if (phonePortraitLayout()) return -Math.min(40, stage.clientHeight * 0.06)
      return -Math.min(120, stage.clientHeight * 0.14)
    }
    const layoutOrigin = () => compactLayout() && !compactSideBySide() ? 'center top' : 'center center'
    const groupScale = () => Math.min(
      1,
      Math.max(1, stage.clientWidth - 32) / Math.max(
        1,
        track.offsetWidth - slides[0].offsetWidth + (Number(badges[0]?.dataset.cardWidth) || 240),
      ),
      track.clientHeight / Math.max(1, slides[0].offsetHeight),
    )
    const syncGroupScale = () => {
      if (track.dataset.view === 'group') gsap.set(track, { scale: groupScale() })
    }
    const syncActiveSlides = (index?: number) => {
      slides.forEach((slide, slideIndex) => {
        const active = index === undefined || slideIndex === index
        const changed = slide.classList.contains('is-active') !== active
        slide.classList.toggle('is-active', active)
        slide.setAttribute('aria-hidden', String(!active))
        slide.inert = !active
        if (!changed) return
        badges[slideIndex]?.dispatchEvent(new CustomEvent('lanyard:visibility', {
          detail: { active },
        }))
      })
    }
    const pull = (targets: typeof badges, direction: number) => {
      const velocity = sequence.scrollTrigger?.getVelocity() ?? 0
      const offset = gsap.utils.clamp(-42, 42, direction * velocity * 0.012)
      if (Math.abs(offset) < 0.5) return
      targets.forEach((badge) => {
        badge?.dispatchEvent(new CustomEvent('lanyard:pull', { detail: { offset } }))
      })
    }

    // Keep the first frame deterministic. In particular, don't let a later
    // slide's initial state hide the first card while the group is still shown.
    syncActiveSlides()
    gsap.set(track, { x: 0, scale: groupScale(), attr: { 'data-view': 'group' } })
    gsap.set(slides, { x: 0, y: 0, scale: 1, autoAlpha: 1 })
    gsap.set(details, { x: 0, autoAlpha: 0 })
    gsap.set(intro, { autoAlpha: 1 })

    // Keep the section fully covering the viewport before the horizontal pass starts.
    // One timeline unit maps to one viewport of scrolling below.
    const coverDuration = 0.4
    sequence
      .to(track, {
        x: 0,
        scale: groupScale,
        duration: coverDuration,
        ease: 'none',
      })
      .fromTo(track, { x: 0, scale: groupScale }, {
        x: () => -(stage.clientWidth + track.offsetWidth * groupScale()) / 2,
        scale: groupScale,
        duration: 1,
        ease: 'none',
        onUpdate: () => pull(badges, -1),
      })
      .to(intro, { autoAlpha: 0, duration: 0.5 }, coverDuration)
    // Everything before this point is the shared group view. Keep its
    // accessibility state in sync when the scrubbed timeline is reversed.
    const individualStart = sequence.duration()
    // The gallery is fully gone before the individual pass starts. Reset
    // every slide's transform as well as its visibility so no old slot
    // position leaks into the next phase.
    sequence
      .set(slides, { x: 0, y: 0, scale: 1, autoAlpha: 0 })
      .set(details, { x: 0, autoAlpha: 0 })
      .set(track, { x: 0, scale: 1, attr: { 'data-view': 'individual' } })

    const exitDuration = 0.35
    const ranges: Array<{
      index: number
      start: number
      detailEnd: number
      end: number
    }> = []
    slides.forEach((slide, index) => {
      // Layout stays in one row. Move the whole badge (pins, canvas and card)
      // relative to its slot, so a change of person never cuts the cord.
      const center = () => (track.offsetWidth - slide.offsetWidth) / 2 - slide.offsetLeft
      const focusOffset = () => {
        if (!compactLayout()) return Math.min(stage.clientWidth * 0.25, 360)
        if (compactSideBySide()) return -Math.min(stage.clientWidth * 0.25, 240)
        return 0
      }
      const focus = () => center() + focusOffset()
      const offRight = () => focus() + (stage.clientWidth + slide.offsetWidth) / 2
      const badge = badges[index]
      const detail = details[index]
      const start = sequence.duration()
      const showDetail = () => {
        detail?.setAttribute('aria-hidden', 'false')
        if (detail) detail.inert = false
      }
      const hideDetail = () => {
        detail?.setAttribute('aria-hidden', 'true')
        if (detail) detail.inert = true
      }
      sequence
        .set(slide, {
          x: offRight,
          y: layoutY,
          scale: layoutScale,
          transformOrigin: layoutOrigin,
          autoAlpha: 0,
        })
        .set(detail, { x: -24, autoAlpha: 0 })
        .to(slide, {
          x: focus,
          y: layoutY,
          scale: layoutScale,
          autoAlpha: 1,
          duration: 0.4,
          ease: 'power2.out',
          immediateRender: false,
          onStart: () => {
            syncActiveSlides(index)
            showDetail()
          },
          onUpdate: () => pull([badge], -1),
        })
        .to(detail, {
          x: 0,
          autoAlpha: 1,
          duration: 0.4,
          ease: 'power2.out',
          immediateRender: false,
        }, '<')
        .to(slide, {
          x: offRight,
          autoAlpha: 0,
          duration: exitDuration,
          ease: 'power2.in',
          onUpdate: () => pull([badge], 1),
        }, '+=0.5')
        .to(detail, {
          x: -24,
          autoAlpha: 0,
          duration: exitDuration,
          ease: 'power2.in',
          onComplete: hideDetail,
        }, '<')
      const end = sequence.duration()
      ranges.push({ index, start, detailEnd: end - exitDuration, end })
    })

    let lastTimelineIndex = -2
    let lastTimelineView: 'group' | 'individual' | undefined
    const syncSequenceState = () => {
      const time = sequence.time()
      // The `set` at `individualStart` can be rendered before the timeline
      // update callback. Use time as the source of truth so a reverse scrub
      // cannot keep a stale individual view below the group boundary; only
      // trust the rendered attribute at the exact boundary.
      const individualView =
        time > individualStart ||
        (time === individualStart && track.dataset.view === 'individual')
      if (!individualView) {
        // A scrub can skip the individual exit callbacks. Reconcile every
        // badge when returning to the group view, but not on every update
        // frame, so a card cannot remain showing its back in the gallery.
        if (lastTimelineView !== 'group') {
          badges.forEach((badge) => {
            badge?.dispatchEvent(new Event('lanyard:show-front'))
          })
        }
        syncActiveSlides()
        details.forEach((detail) => {
          detail.setAttribute('aria-hidden', 'true')
          detail.inert = true
        })
        lastTimelineIndex = -1
        lastTimelineView = 'group'
        return
      }

      lastTimelineView = 'individual'
      const range = ranges.find(({ start, end }) => time >= start && time <= end)
      // At the view switch there is no tween progress yet, but the first
      // individual card is the only valid focus target. This fallback also
      // covers a scrub that lands just before the first segment.
      const index = range?.index ?? (time <= (ranges[0]?.start ?? individualStart) ? 0 : -1)
      syncActiveSlides(index < 0 ? -1 : index)
      details.forEach((detail, detailIndex) => {
        const visible = range?.index === detailIndex && time <= range.detailEnd
        detail.setAttribute('aria-hidden', String(!visible))
        detail.inert = !visible
      })

      // The face is reconciled only when entering a new effective range.
      // This deliberately avoids show-front on every tween callback (or on
      // enter/exit callbacks), preventing unnecessary state churn during scrub.
      if (index >= 0 && index !== lastTimelineIndex) {
        badges[index]?.dispatchEvent(new Event('lanyard:show-front'))
      }
      lastTimelineIndex = index
    }
    sequence.eventCallback('onUpdate', syncSequenceState)
    sequence.eventCallback('onReverseComplete', syncSequenceState)
    syncSequenceState()

    // One timeline unit is one viewport of scrolling. Release the sticky stage
    // during the last exit so the next section arrives with the last card.
    gsap.set(carousel, { height: `${(1 + sequence.duration() - exitDuration) * 100}dvh` })
    window.addEventListener('resize', syncGroupScale)
    ScrollTrigger.create({
      trigger: carousel,
      start: 'top top',
      end: () => `+=${stage.clientHeight * sequence.duration()}`,
      animation: sequence,
      scrub: true,
      invalidateOnRefresh: true,
    })
    ScrollTrigger.refresh()
    return () => {
      window.removeEventListener('resize', syncGroupScale)
      syncActiveSlides()
      slides.forEach((slide) => slide.removeAttribute('aria-hidden'))
      carousel.classList.remove('has-personas-sequence')
    }
  })
  document.addEventListener('astro:before-swap', () => media.revert(), { once: true })
}

if (track && slides.length > 1 && controls && previousButton && nextButton && statusElement && motionPreference.matches) {
  const mobile = window.matchMedia('(max-width: 800px)')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let current = -1
  let pending: { index: number; from: number } | undefined
  let settleTimer: number | undefined
  let pullFrame = 0
  let lastLeft = track.scrollLeft
  let lastSample = 0

  const pullVisibleBadges = (now: number) => {
    pullFrame = 0
    const width = track.clientWidth
    if (!width) return
    const left = Math.max(0, Math.min(track.scrollLeft, track.scrollWidth - width))
    const elapsed = now - lastSample
    const delta = lastLeft - left
    lastSample = now
    lastLeft = left

    // Pull the pins in the direction the cards travel, opposite to scrollLeft.
    // A short velocity look-ahead makes the strap lead the card.
    const limit = Math.min(48, width * 0.12)
    const frameTime = elapsed >= 8 && elapsed <= 50 ? elapsed : 1000 / 60
    const offset = Math.max(-limit, Math.min(limit, delta * 55 / frameTime))
    if (Math.abs(offset) < 0.5) return

    for (let index = Math.floor(left / width); index <= Math.ceil(left / width); index++) {
      badges[index]?.dispatchEvent(new CustomEvent('lanyard:pull', { detail: { offset } }))
    }
  }

  const resetPull = () => {
    cancelAnimationFrame(pullFrame)
    pullFrame = 0
    lastLeft = track.scrollLeft
    lastSample = 0
  }

  const nearestIndex = () => {
    const left = track.scrollLeft
    return slides.reduce((nearest, slide, index) =>
      Math.abs(slide.offsetLeft - left) < Math.abs(slides[nearest].offsetLeft - left) ? index : nearest, 0)
  }

  const syncSelection = (index: number, announce = false) => {
    if (index === current) return
    current = index
    slides.forEach((slide, i) => {
      const active = i === current
      if (slide.classList.contains('is-active') === active) return
      slide.classList.toggle('is-active', active)
      badges[i]?.dispatchEvent(new CustomEvent('lanyard:visibility', { detail: { active } }))
    })

    const focused = document.activeElement
    previousButton.disabled = current === 0
    nextButton.disabled = current === slides.length - 1
    if (focused === previousButton && previousButton.disabled) nextButton.focus({ preventScroll: true })
    if (focused === nextButton && nextButton.disabled) previousButton.focus({ preventScroll: true })

    if (announce) statusElement.textContent = slides[current].getAttribute('aria-label')
  }

  const settle = () => {
    window.clearTimeout(settleTimer)
    if (!mobile.matches) return
    // A queued scrollend can still belong to the previous button press.
    if (pending && Math.abs(track.scrollLeft - pending.from) < 1) return
    pending = undefined
    syncSelection(nearestIndex(), true)
  }

  const step = (direction: number) => {
    const index = (pending?.index ?? nearestIndex()) + direction
    const slide = slides[index]
    if (!mobile.matches || !slide) return

    const from = track.scrollLeft
    const left = slide.offsetLeft
    if (Math.abs(left - from) < 1) {
      // The user reversed direction before the earlier scroll got underway.
      pending = undefined
      track.scrollTo({ left, behavior: 'auto' })
      syncSelection(index, true)
      return
    }
    pending = { index, from }
    // Update the controls immediately so a quick second press is based on the
    // destination card, not on the still-moving scroll position.
    syncSelection(index, true)
    requestAnimationFrame(() => {
      if (!mobile.matches) return
      track.scrollTo({
        left,
        // Keep the control deterministic. Native snap still provides the
        // final alignment, while smooth scrolling can be interrupted by a
        // second press on some mobile browsers.
        behavior: 'auto',
      })
      if (Math.abs(track.scrollLeft - left) > 1) track.scrollLeft = left
    })
    window.clearTimeout(settleTimer)
    settleTimer = window.setTimeout(settle, 220)
  }

  previousButton.addEventListener('click', () => step(-1))
  nextButton.addEventListener('click', () => step(1))

  const clearPending = () => { pending = undefined }
  track.addEventListener('pointerdown', clearPending, { passive: true })
  track.addEventListener('wheel', clearPending, { passive: true })

  track.addEventListener('scrollend', settle)
  track.addEventListener('scroll', () => {
    if (!mobile.matches) return
    if (!reducedMotion.matches && !pullFrame) pullFrame = requestAnimationFrame(pullVisibleBadges)
    // Keep a fallback timer for browsers without reliable scrollend support.
    window.clearTimeout(settleTimer)
    settleTimer = window.setTimeout(settle, 160)
  }, { passive: true })

  mobile.addEventListener('change', () => {
    clearPending()
    resetPull()
    window.clearTimeout(settleTimer)
    if (mobile.matches) {
      // Native snap can keep the old transformed position during the resize.
      // Align the selected slide after the desktop timeline has reverted.
      const index = Math.max(0, current)
      requestAnimationFrame(() => {
        if (!mobile.matches) return
        track.scrollTo({ left: slides[index].offsetLeft, behavior: 'auto' })
        syncSelection(index)
        resetPull()
      })
    }
  })
  reducedMotion.addEventListener('change', resetPull)

  syncSelection(nearestIndex())
  controls.hidden = false
}
