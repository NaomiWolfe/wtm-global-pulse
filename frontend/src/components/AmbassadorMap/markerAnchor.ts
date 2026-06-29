// Vertical screen position (as fraction of viewport height) where the marker
// should land after panning, leaving room above for the popup card without
// overlapping the header + search bar. Mobile popups are taller (stacked
// layout), so anchor lower.
export function getMarkerAnchorFraction(): number {
  return window.innerWidth < 640 ? 0.92 : 0.88;
}
