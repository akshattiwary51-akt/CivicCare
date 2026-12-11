import { useEffect } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { Activity, Report } from '@/types'

const colorFor = (r: Report) => r.status === 'resolved' ? '#2a9d62' : r.status === 'rejected' ? '#94a3b8' : '#e5484d'
function Fit({ points }: { points: [number, number][] }) {
  const map = useMap()
  useEffect(() => { if (points.length) map.fitBounds(points, { padding: [40, 40], maxZoom: 17 }) }, [map, points])
  return null
}
function Picker({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: e => onPick(e.latlng.lat, e.latlng.lng) })
  return null
}

export function MapView({ reports = [], activities = [], hotspots = [], height = 420, onPick, pin }: {
  reports?: Report[]; activities?: Activity[]; hotspots?: { lat: number; lng: number; count: number; label: string }[]
  height?: number; onPick?: (lat: number, lng: number) => void; pin?: [number, number] | null
}) {
  const pts: [number, number][] = [...reports.map(r => [r.lat, r.lng] as [number, number]), ...activities.map(a => [a.lat, a.lng] as [number, number])]
  if (pin) pts.push(pin)
  return (
    <MapContainer center={pin ?? [12.9716, 77.5946]} zoom={16} style={{ height }} className="w-full" scrollWheelZoom={false}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {pts.length > 0 && !onPick && <Fit points={pts} />}
      {onPick && <Picker onPick={onPick} />}
      {hotspots.filter(h => h.count >= 2).map(h => (
        <CircleMarker key={h.label} center={[h.lat, h.lng]} radius={22 + h.count * 4} pathOptions={{ color: '#f59e0b', fillColor: '#f59e0b', fillOpacity: 0.18, weight: 1 }}>
          <Popup><b>Recurring hotspot</b><br />{h.label} — {h.count} reports</Popup>
        </CircleMarker>
      ))}
      {reports.map(r => (
        <CircleMarker key={r.id} center={[r.lat, r.lng]} radius={8} pathOptions={{ color: '#fff', weight: 2, fillColor: colorFor(r), fillOpacity: 1 }}>
          <Popup><b>{r.title}</b><br />{r.category}<br />Status: {r.status.replace('_', ' ')}</Popup>
        </CircleMarker>
      ))}
      {activities.map(a => (
        <CircleMarker key={a.id} center={[a.lat, a.lng]} radius={8} pathOptions={{ color: '#fff', weight: 2, fillColor: a.status === 'completed' ? '#1c7f4e' : '#2563eb', fillOpacity: 1 }}>
          <Popup><b>{a.title}</b><br />Activity · {a.status.replace('_', ' ')}<br />{a.date}</Popup>
        </CircleMarker>
      ))}
      {pin && <CircleMarker center={pin} radius={10} pathOptions={{ color: '#fff', weight: 3, fillColor: '#10231a', fillOpacity: 1 }} />}
    </MapContainer>
  )
}
