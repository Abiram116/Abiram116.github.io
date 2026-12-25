import Lenis from 'lenis';

/** how closely the page follows a wheel with notches, the way Lenis counts it */
const NOTCH = 0.11;

/**
 * Smooth scrolling for a mouse or a trackpad.
 *
 * The two aren't alike. A wheel with notches sends one big step at a time, and
 * each has to be spread out. A trackpad or a Magic Mouse sends a small step every
 * frame and glides to a stop by itself. Smoothing that a second time makes the
 * page trail behind the fingers, so the smoothing here lasts only a little longer
 * than the wait between steps.
 */
export class Scroller extends Lenis {
  private last = -1e9; private gap = 60; private follow = NOTCH;
  /** the browser has this gesture, and keeps it until the fingers rest */
  private theirs = false;

  constructor() {
    super({ lerp: NOTCH, anchors: true });
    this.options.virtualScroll = ({ event }) => !(event instanceof WheelEvent) || this.wheel(event);
  }

  /**
   * Lenis stops when the page and its target round to the same pixel. It can creep
   * towards exactly half a pixel forever, and all that time it pulls the page back
   * from the keyboard and the scrollbar. So no target is ever left on the half.
   */
  override scrollTo(...[to, o]: Parameters<Lenis['scrollTo']>) {
    const half = typeof to !== 'number' || Math.abs((to % 1) - 0.5) < 0.02;
    super.scrollTo(to, { ...o, offset: (o?.offset ?? 0) + (half ? 0.04 : 0), lerp: o?.programmatic === false ? this.follow : o?.lerp });
  }

  /** Looks at one wheel event before Lenis does. False leaves it to the browser. */
  private wheel(e: WheelEvent) {
    const wait = e.timeStamp - this.last, fresh = wait > 140, x = Math.abs(e.deltaX), y = Math.abs(e.deltaY);
    this.last = e.timeStamp;
    if (fresh) this.theirs = false;
    // A sideways swipe is how you go back on a Mac, and a page that's zoomed in has to be dragged around.
    // What can't be cancelled is already scrolling without us, and two of us pulling would make it shake.
    if (!e.cancelable || (visualViewport?.scale ?? 1) > 1.01 || (fresh ? x > y : x > 3 && x > y * 3)) this.theirs = true;
    if (this.theirs) {
      if (this.isScrolling === 'smooth') super.scrollTo(this.scroll, { immediate: true });
      return false;
    }
    // The old wheelDelta counts 120 for a notch. On a Mac everything is three times deltaY, so there only the timing tells them apart.
    const old = (e as { wheelDeltaY?: number }).wheelDeltaY ?? 0, notch = e.deltaMode !== 0 || (old !== 0 && old % 120 === 0 && old !== -3 * e.deltaY);
    this.gap = notch || fresh ? 60 : this.gap + (Math.min(wait, 60) - this.gap) * 0.4;
    this.follow = 1000 / 60 / Math.min(1000 / 60 / NOTCH, Math.max(24, this.gap * 2.5));
    return true;
  }
}
