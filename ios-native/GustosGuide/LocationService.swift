import CoreLocation
import Foundation
import GustosGuideKit

@MainActor
@Observable
final class LocationService {
    var spot: Spot?
    var denied = false
    var locating = false

    private let bridge = LocationBridge()

    init() {
        bridge.owner = self
    }

    func request() {
        locating = true
        denied = false
        bridge.request()
    }

    fileprivate func applyAuthorization(_ status: CLAuthorizationStatus) {
        switch status {
        case .authorizedAlways, .authorizedWhenInUse:
            bridge.requestFix()
        case .denied, .restricted:
            denied = true
            locating = false
        default:
            break
        }
    }

    fileprivate func applyFix(lat: Double, lng: Double) {
        spot = Spot(lat: lat, lng: lng)
        locating = false
    }

    fileprivate func applyFailure() {
        locating = false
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
