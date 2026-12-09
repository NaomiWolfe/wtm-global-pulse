"""Hand-checked coordinates for Ambassadors whose city name is ambiguous.

Advocu's optional ``cityState`` field disambiguates most duplicate city names, but
when it is empty a query like "Brunswick, United States of America" can resolve to
the wrong place. Use this list as a backup for those cases. Entries here
are keyed by Advocu ``userId`` so only the listed person moves; anyone else with the
same city name is still geocoded normally.

Coordinates are GeoJSON ``[lng, lat]``. To add someone, look up their city with its
state or region on https://nominatim.openstreetmap.org and copy ``lon`` then ``lat``.
"""

LOCATION_OVERRIDES: dict[str, list[float]] = {
    # Naomi Latini Wolfe: Brunswick, Glynn County, Georgia (not Brunswick County, Virginia)
    "6691c277d2530d16449abd3b": [-81.4914894, 31.1499528],
}
