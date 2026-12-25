import Foundation

public enum NearMeEngine {
    public static let farKm = 80.0
    public static let nearFocusKm = 3.0
    public static let focusMarginKm = 2.0

    public static func distanceKm(_ a: Spot, _ b: Spot) -> Double {
        let rad = Double.pi / 180
        let dLat = (b.lat - a.lat) * rad
        let dLng = (b.lng - a.lng) * rad
        let h = sin(dLat / 2) * sin(dLat / 2)
            + cos(a.lat * rad) * cos(b.lat * rad) * sin(dLng / 2) * sin(dLng / 2)
        return 2 * 6371 * asin(min(1, sqrt(h)))
    }

    public static func milesBetween(_ a: Spot, _ b: Spot) -> Double {
        let radius = 3958.7613
        let dLat = (b.lat - a.lat) * .pi / 180
        let dLng = (b.lng - a.lng) * .pi / 180
        let lat1 = a.lat * .pi / 180
        let lat2 = b.lat * .pi / 180
        let h = sin(dLat / 2) * sin(dLat / 2) + cos(lat1) * cos(lat2) * sin(dLng / 2) * sin(dLng / 2)
        return 2 * radius * asin(min(1, sqrt(h)))
    }

    public static func formatDistance(km: Double, city: CityID) -> String {
        let metric = city.usesMetricDistance
        let value = metric ? km : km / 1.609344
        let unit = metric ? "km" : "mi"
        if value < 0.1 { return "0.1 \(unit)" }
        if value < 10 { return String(format: "%.1f %@", value, unit) }
        return "\(Int(value.rounded())) \(unit)"
    }

    public static func formatMiles(_ miles: Double) -> String {
        if miles < 0.1 { return "< 0.1 mi" }
        if miles < 10 { return String(format: "%.1f mi", miles) }
        return "\(Int(miles.rounded())) mi"
    }

    public static func nearestKm(spot: Spot, places: [Spot]) -> Double? {
        var best: Double?
        for place in places {
            let km = distanceKm(spot, place)
            if best == nil || km < best! { best = km }
        }
        return best
    }

    public static func isFarFromCity(spot: Spot, places: [Spot]) -> Bool {
        guard let km = nearestKm(spot: spot, places: places) else { return false }
        return km > farKm
    }

    public static func insidePinBounds(spot: Spot, places: [Spot], marginKm: Double = focusMarginKm) -> Bool {
        var south = Double.infinity
        var north = -Double.infinity
        var west = Double.infinity
        var east = -Double.infinity
        for place in places {
            guard place.lat.isFinite, place.lng.isFinite else { continue }
            south = min(south, place.lat)
            north = max(north, place.lat)
            west = min(west, place.lng)
            east = max(east, place.lng)
        }
        guard south.isFinite else { return false }
        let midLat = (south + north) / 2
        let dLat = kmToLat(marginKm)
        let dLng = kmToLng(marginKm, lat: midLat)
        return spot.lat >= south - dLat && spot.lat <= north + dLat
            && spot.lng >= west - dLng && spot.lng <= east + dLng
    }

    /// Fly the map to Near Me only when the reader is among this city's pins.
    /// A Seattle map with a Redmond fix (~16 km, still under FAR_KM) must not jump to the Eastside.
    public static func shouldFocusNearMe(spot: Spot, places: [Spot]) -> Bool {
        guard !places.isEmpty else { return false }
        if let km = nearestKm(spot: spot, places: places), km <= nearFocusKm { return true }
        return insidePinBounds(spot: spot, places: places, marginKm: focusMarginKm)
    }

    public static func closestCity(spot: Spot, cities: [(city: CityID, places: [Spot])]) -> (city: CityID, km: Double)? {
        var best: (city: CityID, km: Double)?
        for entry in cities {
            guard let km = nearestKm(spot: spot, places: entry.places), km <= farKm else { continue }
            if best == nil || km < best!.km {
                best = (entry.city, km)
            }
        }
        return best
    }

    private static func kmToLat(_ km: Double) -> Double { km / 111.32 }

    private static func kmToLng(_ km: Double, lat: Double) -> Double {
        let scale = cos(lat * .pi / 180)
        return km / (111.32 * max(0.2, abs(scale)))
    }
}

public enum ExploreArea {
    public static func insideArea(_ place: Spot, box: AreaBox) -> Bool {
        place.lat >= box.south && place.lat <= box.north && place.lng >= box.west && place.lng <= box.east
    }

    public static func pinBox(_ places: [Spot]) -> AreaBox? {
        var south = Double.infinity
        var north = -Double.infinity
        var west = Double.infinity
        var east = -Double.infinity
        for place in places {
            guard place.lat.isFinite, place.lng.isFinite else { continue }
            south = min(south, place.lat)
            north = max(north, place.lat)
            west = min(west, place.lng)
            east = max(east, place.lng)
        }
        guard south.isFinite else { return nil }
        return AreaBox(south: south, north: north, west: west, east: east)
    }

    public static func boxesOverlap(_ a: AreaBox, _ b: AreaBox) -> Bool {
        a.south <= b.north && a.north >= b.south && a.west <= b.east && a.east >= b.west
    }

    public static func areaFitsCity(_ area: AreaBox?, places: [Spot]) -> Bool {
        guard let area else { return false }
        if places.isEmpty { return true }
        if places.contains(where: { insideArea($0, box: area) }) { return true }
        guard let bounds = pinBox(places) else { return false }
        return boxesOverlap(area, bounds)
    }

    public static func usableArea(_ area: AreaBox?, places: [Spot]) -> AreaBox? {
        guard let area else { return nil }
        return areaFitsCity(area, places: places) ? area : nil
    }

    public static func shownPlaceCount(listedCount: Int, pinnedVisible: Bool, pinnedInListed: Bool) -> Int {
        if pinnedVisible && !pinnedInListed { return listedCount + 1 }
        return listedCount
    }
}
