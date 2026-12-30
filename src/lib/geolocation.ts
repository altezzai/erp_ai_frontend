export interface GeoCoordinates {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

export function getCurrentPosition(): Promise<GeoCoordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Your browser does not support GPS location.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy),
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(
              new Error(
                'Location permission was denied. Please allow location access in your browser to check in from the office, or switch to WFH / Remote.',
              ),
            );
            break;
          case err.POSITION_UNAVAILABLE:
            reject(
              new Error(
                'Unable to determine your location right now. Please enable GPS/Location Services or switch to WFH / Remote.',
              ),
            );
            break;
          case err.TIMEOUT:
            reject(new Error('Location request timed out. Please try again near a window or switch to WFH / Remote.'));
            break;
          default:
            reject(new Error('Could not read your location. Please try again or switch to WFH / Remote.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      },
    );
  });
}
