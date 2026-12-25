import CoreLocation
import Foundation
import GustosGuideKit

@MainActor
@Observable
final class LocationService {
    var spot: Spot?
    var denied = false
    var locating = false
    /// Bumps on every successful fix, including a repeat tap at the same coordinates.
    var fixSerial = 0

    private let bridge = LocationBridge()
    private var wantsFix = false

    init() {
        bridge.owner = self
    }

    func request() {
        wantsFix = true
        locating = true
        denied = false
        bridge.request()
    }

    fileprivate func applyAuthorization(_ status: CLAuthorizationStatus) {
        guard wantsFix else { return }
        switch status {
        case .authorizedAlways, .authorizedWhenInUse:
            bridge.requestFix()
        case .denied, .restricted:
            denied = true
            locating = false
            wantsFix = false
        default:
            break
        }
    }

    fileprivate func applyFix(lat: Double, lng: Double) {
        guard wantsFix else { return }
        spot = Spot(lat: lat, lng: lng)
        fixSerial += 1
        locating = false
        wantsFix = false
    }

    fileprivate func applyFailure() {
        guard wantsFix else { return }
        locating = false
        wantsFix = false
    }
}

private final class LocationBridge: NSObject, CLLocationManagerDelegate, @unchecked Sendable {
    weak var owner: LocationService?
    private let manager = CLLocationManager()

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }

    func request() {
        switch manager.authorizationStatus {
        case .notDetermined:
            manager.requestWhenInUseAuthorization()
        case .denied, .restricted:
            Task { @MainActor in
                owner?.applyAuthorization(manager.authorizationStatus)
            }
        default:
            manager.requestLocation()
        }
    }

    func requestFix() {
        manager.requestLocation()
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        Task { @MainActor in
            owner?.applyAuthorization(status)
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location = locations.last else { return }
        let lat = location.coordinate.latitude
        let lng = location.coordinate.longitude
        Task { @MainActor in
            owner?.applyFix(lat: lat, lng: lng)
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in
            owner?.applyFailure()
        }
    }
}
