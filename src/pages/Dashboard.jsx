import { useEffect, useState } from "react";
import { divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { api } from "../api/axios";
import PageHeader from "../components/PageHeader/PageHeader";
import StatCard from "../components/StatCard/StatCard";
import "./Dashboard.css";

const DEFAULT_CENTER = [-6.2088, 106.8456];
const locationIcon = divIcon({
    className: "location-marker",
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
});

function getValidLocations(locations) {
    return (locations || []).flatMap((location) => {
        const latitude = Number(location.latitude);
        const longitude = Number(location.longitude);

        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return [];
        }

        return [{ ...location, latitude, longitude }];
    });
}

export default function Dashboard() {
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        api.dashboard()
            .then((result) => {
                if (active) setData(result);
            })
            .catch((cause) => {
                if (active) setError(cause.message);
            });
        return () => {
            active = false;
        };
    }, []);

    const locations = getValidLocations(data?.locations);
    const firstLocation = locations[0];

    return (
        <div>
            <PageHeader title="Dashboard Overview" />
            {error ? (
                <p className="page-error" role="alert">
                    {error}
                </p>
            ) : null}
            {!data && !error ? (
                <p className="page-loading">Memuat dashboard...</p>
            ) : null}
            {data ? (
                <>
                    <section className="stats-grid" aria-label="Ringkasan">
                        <StatCard
                            label="Total Cabang"
                            value={data.totalCabang}
                            tone="blue"
                            icon="fa-store"
                        />
                        <StatCard
                            label="Total User"
                            value={data.totalUsers}
                            tone="green"
                            icon="fa-users"
                        />
                        <StatCard
                            label="Total Order"
                            value={data.totalOrders}
                            tone="orange"
                            icon="fa-shopping-cart"
                        />
                        <StatCard
                            label="Total Transaksi"
                            value={data.totalTransaksiFormatted}
                            tone="red"
                            icon="fa-wallet"
                        />
                    </section>
                    <section className="map-wrapper">
                        <header>
                            <h2>Sebaran Lokasi</h2>
                        </header>
                        <MapContainer
                            className="dashboard-map"
                            center={
                                firstLocation
                                    ? [
                                          firstLocation.latitude,
                                          firstLocation.longitude,
                                      ]
                                    : DEFAULT_CENTER
                            }
                            zoom={13}
                            scrollWheelZoom
                        >
                            <TileLayer
                                attribution="App Center"
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            {locations.map((location, index) => (
                                <Marker
                                    key={`${location.name}-${index}`}
                                    position={[
                                        location.latitude,
                                        location.longitude,
                                    ]}
                                    icon={locationIcon}
                                >
                                    <Popup>
                                        <strong>{location.name}</strong>
                                    </Popup>
                                </Marker>
                            ))}
                        </MapContainer>
                    </section>
                </>
            ) : null}
        </div>
    );
}
