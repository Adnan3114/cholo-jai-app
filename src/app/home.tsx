import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { AppThemeColors, useAppTheme } from '@/constants/app-theme';
import { API_BASE_URL } from '@/constants/api';
import { useSession } from '@/context/session';
import { useThemePreference } from '@/context/theme-preference';

type Vehicle = {
  id: string | number;
  name: string;
  type: string | null;
  status: string | null;
  latitude: number;
  longitude: number;
  lastUpdate: string | null;
};

type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

type MapLanguage = 'local' | 'english';

const defaultRegion: Region = {
  latitude: 23.8103,
  longitude: 90.4125,
  latitudeDelta: 0.015,
  longitudeDelta: 0.015,
};

export default function HomeScreen() {
  const colors = useAppTheme();
  const styles = createStyles(colors);
  const { isDarkTheme } = useThemePreference();
  const { sessionToken, user } = useSession();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [mapRegion, setMapRegion] = useState<Region>(defaultRegion);
  const [mapLanguage, setMapLanguage] = useState<MapLanguage>('local');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const mapHtml = useMemo(
    () => buildMapHtml(vehicles, mapRegion, isDarkTheme, colors, mapLanguage),
    [colors, isDarkTheme, mapLanguage, mapRegion, vehicles]
  );

  useEffect(() => {
    if (!user || !sessionToken) {
      router.replace('/');
    }
  }, [sessionToken, user]);

  const loadVehicles = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/vehicles`, {
        headers: {
          'x-session-token': sessionToken,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(data.message || 'Could not load vehicle locations.');
        return;
      }

      const validVehicles = (data.vehicles || []).filter(isValidVehicleLocation);

      setVehicles(validVehicles);

      if (validVehicles.length) {
        setMapRegion(getRegionForVehicles(validVehicles));
      }
    } catch {
      setErrorMessage('Could not connect to the vehicle server.');
    } finally {
      setIsLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken) {
      return;
    }

    const timer = setTimeout(() => {
      loadVehicles();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadVehicles, sessionToken]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <WebView
          javaScriptEnabled
          key={`${mapLanguage}-${isDarkTheme ? 'dark' : 'light'}`}
          originWhitelist={['*']}
          source={{ html: mapHtml }}
          style={styles.map}
        />

        <Pressable
          accessibilityLabel={
            mapLanguage === 'local'
              ? 'Switch map language to English'
              : 'Switch map language to local'
          }
          accessibilityRole="button"
          onPress={() =>
            setMapLanguage((currentLanguage) =>
              currentLanguage === 'local' ? 'english' : 'local'
            )
          }
          style={({ pressed }) => [styles.languageToggle, pressed && styles.pressed]}>
          <Text style={styles.languageToggleText}>
            {mapLanguage === 'local' ? 'EN' : 'Local'}
          </Text>
        </Pressable>

        {isLoading ? (
          <View style={styles.statusPill}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.statusText}>Loading vehicles...</Text>
          </View>
        ) : null}

        {!isLoading && !vehicles.length ? (
          <View style={styles.statusPill}>
            <Text style={styles.statusTitle}>No vehicles found</Text>
            <Text style={styles.statusText}>No latitude and longitude rows are available yet.</Text>
          </View>
        ) : null}

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <View style={styles.floatingActions}>
          <Pressable
            accessibilityLabel="My vehicles"
            accessibilityRole="button"
            onPress={() => router.push('/vehicles')}
            style={({ pressed }) => [styles.floatingButton, styles.addVehicleButton, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'car.fill', android: 'directions_car', web: 'directions_car' }}
              size={26}
              tintColor={colors.primaryText}
            />
          </Pressable>
          <Pressable
            accessibilityLabel="Refresh vehicles"
            accessibilityRole="button"
            onPress={loadVehicles}
            style={({ pressed }) => [styles.floatingButton, styles.refreshButton, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
              size={25}
              tintColor={colors.primary}
            />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function isValidVehicleLocation(vehicle: Vehicle) {
  return Number.isFinite(vehicle.latitude) && Number.isFinite(vehicle.longitude);
}

function getRegionForVehicles(vehicles: Vehicle[]): Region {
  if (vehicles.length === 1) {
    return {
      latitude: vehicles[0].latitude,
      longitude: vehicles[0].longitude,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };
  }

  const latitudes = vehicles.map((vehicle) => vehicle.latitude);
  const longitudes = vehicles.map((vehicle) => vehicle.longitude);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);
  const latitudeDelta = Math.max((maxLatitude - minLatitude) * 1.2, 0.015);
  const longitudeDelta = Math.max((maxLongitude - minLongitude) * 1.2, 0.015);

  return {
    latitude: (minLatitude + maxLatitude) / 2,
    longitude: (minLongitude + maxLongitude) / 2,
    latitudeDelta,
    longitudeDelta,
  };
}

function formatMapDate(value: string) {
  return String(value).replace('T', ' ').slice(0, 19);
}

function buildMapHtml(
  vehicles: Vehicle[],
  region: Region,
  isDarkTheme: boolean,
  colors: AppThemeColors,
  mapLanguage: MapLanguage
) {
  const markers = JSON.stringify(
    vehicles.map((vehicle) => ({
      id: vehicle.id,
      name: vehicle.name || `Vehicle ${vehicle.id}`,
      latitude: vehicle.latitude,
      longitude: vehicle.longitude,
      lastUpdate: vehicle.lastUpdate ? formatMapDate(vehicle.lastUpdate) : '',
    }))
  );

  const zoom = getLeafletZoom(region);
  const tileUrl = mapLanguage === 'english'
    ? isDarkTheme
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
    : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution = mapLanguage === 'english'
    ? '&copy; OpenStreetMap contributors &copy; CARTO'
    : '&copy; OpenStreetMap contributors';
  const shouldFilterTiles = isDarkTheme && mapLanguage === 'local';

  return `
<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
    <style>
      html, body, #map {
        height: 100%;
        margin: 0;
        padding: 0;
        width: 100%;
      }
      .leaflet-container {
        background: ${colors.surfaceBand};
        font-family: Arial, sans-serif;
      }
      .leaflet-popup-content-wrapper,
      .leaflet-popup-tip {
        background: ${colors.surface};
        color: ${colors.text};
      }
      .marker-label {
        color: ${colors.text};
        font-size: 13px;
        line-height: 18px;
      }
      .marker-title {
        font-weight: 700;
      }
      .vehicle-marker {
        filter: drop-shadow(0 4px 5px rgba(0, 0, 0, 0.32));
        height: 34px;
        width: 34px;
      }
      .leaflet-control-attribution {
        background: ${isDarkTheme ? 'rgba(16, 40, 63, 0.82)' : 'rgba(255, 255, 255, 0.82)'} !important;
        color: ${colors.textMuted} !important;
      }
      .leaflet-control-attribution a {
        color: ${colors.primary} !important;
      }
      ${shouldFilterTiles ? `
      .leaflet-tile {
        filter: invert(1) hue-rotate(180deg) brightness(0.86) contrast(0.92);
      }
      ` : ''}
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      const vehicles = ${markers};
      const map = L.map('map', {
        center: [${region.latitude}, ${region.longitude}],
        zoom: ${zoom},
        zoomControl: false
      });

      L.tileLayer('${tileUrl}', {
        maxZoom: 19,
        attribution: '${attribution}'
      }).addTo(map);

      const vehicleIcon = L.divIcon({
        className: '',
        html: '<svg class="vehicle-marker" viewBox="0 0 48 48" aria-hidden="true"><path fill="${colors.primary}" d="M13.2 18.4 16.7 10c.5-1.2 1.7-2 3-2h8.6c1.3 0 2.5.8 3 2l3.5 8.4 3.1 1.2c1.3.5 2.1 1.7 2.1 3.1V34c0 1.1-.9 2-2 2h-2.5c-.8 0-1.5-.5-1.8-1.2l-.8-1.8H15.1l-.8 1.8c-.3.7-1 1.2-1.8 1.2H10c-1.1 0-2-.9-2-2V22.7c0-1.4.8-2.6 2.1-3.1l3.1-1.2Z"/><path fill="${colors.primaryText}" d="M18.6 12.5 16.2 18h15.6l-2.4-5.5c-.2-.5-.7-.8-1.2-.8h-8.4c-.5 0-1 .3-1.2.8ZM14.5 28a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm19 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg>',
        iconAnchor: [17, 17],
        iconSize: [34, 34],
        popupAnchor: [0, -18]
      });

      vehicles.forEach((vehicle) => {
        L.marker([vehicle.latitude, vehicle.longitude], { icon: vehicleIcon })
          .addTo(map)
          .bindPopup(
            '<div class="marker-label"><div class="marker-title">' +
              vehicle.name +
              '</div>' +
              (vehicle.lastUpdate ? 'Last update: ' + vehicle.lastUpdate : '') +
            '</div>'
          );
      });
    </script>
  </body>
</html>`;
}

function getLeafletZoom(region: Region) {
  const delta = Math.max(region.latitudeDelta, region.longitudeDelta);

  if (delta <= 0.02) {
    return 17;
  }

  if (delta <= 0.05) {
    return 16;
  }

  if (delta <= 0.12) {
    return 15;
  }

  if (delta <= 0.3) {
    return 14;
  }

  return 12;
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  languageToggle: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    elevation: 5,
    height: 36,
    justifyContent: 'center',
    minWidth: 54,
    paddingHorizontal: 12,
    position: 'absolute',
    right: 14,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    top: 14,
    zIndex: 6,
  },
  languageToggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  statusPill: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    elevation: 4,
    left: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    position: 'absolute',
    right: 18,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    top: 62,
  },
  statusTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 5,
    textAlign: 'center',
  },
  errorText: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    borderRadius: 7,
    borderWidth: 1,
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
    left: 18,
    position: 'absolute',
    right: 18,
    top: 62,
    paddingHorizontal: 12,
    paddingVertical: 10,
    zIndex: 5,
  },
  mapAttribution: {
    backgroundColor: colors.surface,
    borderRadius: 4,
    bottom: 96,
    color: colors.textMuted,
    fontSize: 10,
    left: 12,
    paddingHorizontal: 6,
    paddingVertical: 3,
    position: 'absolute',
  },
  floatingActions: {
    alignItems: 'center',
    bottom: 24,
    flexDirection: 'row',
    gap: 14,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
  },
  floatingButton: {
    alignItems: 'center',
    borderRadius: 31,
    elevation: 6,
    height: 62,
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    width: 62,
  },
  addVehicleButton: {
    backgroundColor: colors.primary,
  },
  refreshButton: {
    backgroundColor: colors.surfaceSoft,
  },
  pressed: {
    opacity: 0.78,
  },
  });
}
