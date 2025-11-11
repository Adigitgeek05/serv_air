"use client"

import { useState, useEffect } from "react"
import { AlertCircle, Wind, Droplets, Gauge } from "lucide-react"
import AQIMetric from "@/components/aqi-metric"
import AlertNotification from "@/components/alert-notification"
import AirQualityChart from "@/components/air-quality-chart"
import ThresholdSettings from "@/components/threshold-settings"

export default function AirQualityDashboard() {
  const [metrics, setMetrics] = useState({
    aqi: 0,
    pm25: 0,
    pm10: 0,
    no2: 0,
    o3: 0,
    co2: 0,
    temperature: 0,
    humidity: 0,
    mq135: 0,
  })

  const [thresholds, setThresholds] = useState({
    aqi: 100,
    pm25: 35,
    pm10: 50,
    no2: 60,
    o3: 70,
    co2: 1000,
  })

  const [alerts, setAlerts] = useState<Array<{ id: string; metric: string; value: number; threshold: number }>>([])
  const [showSettings, setShowSettings] = useState(false)
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<"connected" | "disconnected" | "loading">("loading")

  useEffect(() => {
    const fetchDeviceData = async () => {
      try {
        setConnectionStatus("loading")
        const response = await fetch("/api/air-quality")
        if (response.ok) {
          const data = await response.json()
          setMetrics((prev) => ({
            ...prev,
            temperature: data.temperature || 0,
            humidity: data.humidity || 0,
            mq135: data.mq135 || 0,
            pm25: data.pm25 || 0,
            pm10: data.pm10 || 0,
            aqi: calculateAQI(data.pm25 || 0, data.pm10 || 0),
          }))
          setLastUpdate(new Date())
          setConnectionStatus("connected")
          setLoading(false)
        } else {
          setConnectionStatus("disconnected")
        }
      } catch (error) {
        console.error("[v0] Failed to fetch device data:", error)
        setConnectionStatus("disconnected")
        setLoading(false)
      }
    }

    fetchDeviceData()
    const interval = setInterval(fetchDeviceData, 5000)
    return () => clearInterval(interval)
  }, [])

  const calculateAQI = (pm25: number, pm10: number) => {
    if (pm25 <= 12) return (pm25 / 12) * 50
    if (pm25 <= 35.4) return 50 + ((pm25 - 12) / 23.4) * 50
    if (pm25 <= 55.4) return 100 + ((pm25 - 35.4) / 20) * 50
    if (pm25 <= 150.4) return 150 + ((pm25 - 55.4) / 95) * 50
    return 200 + ((pm25 - 150.4) / 250) * 100
  }

  useEffect(() => {
    const newAlerts = []
    const metricsObj = {
      "PM2.5": metrics.pm25,
      PM10: metrics.pm10,
      CO2: metrics.co2,
      AQI: metrics.aqi,
    }

    Object.entries(metricsObj).forEach(([key, value]) => {
      const thresholdKey = key.toLowerCase().replace("₂", "2") as keyof typeof thresholds
      if (thresholds[thresholdKey] && value > thresholds[thresholdKey]) {
        newAlerts.push({
          id: `${key}-${Date.now()}`,
          metric: key,
          value: typeof value === "number" ? Math.round(value * 10) / 10 : value,
          threshold: thresholds[thresholdKey],
        })
      }
    })

    if (newAlerts.length > 0) {
      setAlerts((prev) => [...newAlerts, ...prev.slice(0, 4)])
    }
  }, [metrics, thresholds])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setHistory((prev) => [{ ...metrics, timestamp: new Date() }, ...prev.slice(0, 19)])
    }, 5000)

    return () => clearTimeout(timeout)
  }, [metrics])

  const getAQIStatus = (aqi: number) => {
    if (aqi <= 50) return { label: "Good", color: "bg-green-500" }
    if (aqi <= 100) return { label: "Moderate", color: "bg-yellow-500" }
    if (aqi <= 150) return { label: "Unhealthy for Sensitive Groups", color: "bg-orange-500" }
    if (aqi <= 200) return { label: "Unhealthy", color: "bg-red-500" }
    return { label: "Very Unhealthy", color: "bg-purple-600" }
  }

  const status = getAQIStatus(metrics.aqi)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-4 sm:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-4xl font-bold mb-2">Air Quality Monitor</h1>
            <p className="text-slate-400">
              Real-time air quality tracking with threshold alerts
              {lastUpdate && ` • Last update: ${lastUpdate.toLocaleTimeString()}`}
              {" • "}
              <span className={connectionStatus === "connected" ? "text-green-400" : "text-red-400"}>
                {connectionStatus === "connected"
                  ? "✓ Connected"
                  : connectionStatus === "loading"
                    ? "⟳ Connecting..."
                    : "✗ Disconnected"}
              </span>
            </p>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
          >
            ⚙️ Settings
          </button>
        </div>

        {/* Main AQI Status */}
        <div className={`p-6 rounded-2xl ${status.color} bg-opacity-10 border border-opacity-20 border-current`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-300 text-sm mb-1">Current Air Quality Index</p>
              <p className="text-5xl font-bold">{loading ? "---" : Math.round(metrics.aqi)}</p>
              <p className={`text-lg font-semibold mt-2 ${status.color} bg-clip-text text-transparent`}>
                {status.label}
              </p>
            </div>
            <AlertCircle className={`w-16 h-16 ${status.color}`} />
          </div>
        </div>
      </div>

      {/* Alerts Section */}
      {alerts.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 text-slate-200">Active Alerts</h2>
          <div className="space-y-3">
            {alerts.slice(0, 3).map((alert) => (
              <AlertNotification key={alert.id} alert={alert} />
            ))}
          </div>
        </div>
      )}

      {/* Settings Panel */}
      {showSettings && (
        <div className="mb-8">
          <ThresholdSettings thresholds={thresholds} setThresholds={setThresholds} />
        </div>
      )}

      {/* Metrics Grid */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4 text-slate-200">Detailed Metrics</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AQIMetric
            label="PM2.5"
            value={metrics.pm25}
            unit="µg/m³"
            threshold={thresholds.pm25}
            icon={<Droplets className="w-5 h-5" />}
            color="bg-blue-500"
          />
          <AQIMetric
            label="PM10"
            value={metrics.pm10}
            unit="µg/m³"
            threshold={thresholds.pm10}
            icon={<Wind className="w-5 h-5" />}
            color="bg-slate-400"
          />
          <AQIMetric
            label="Temperature"
            value={metrics.temperature}
            unit="°C"
            threshold={40}
            icon={<Gauge className="w-5 h-5" />}
            color="bg-amber-500"
          />
          <AQIMetric
            label="Humidity"
            value={metrics.humidity}
            unit="%"
            threshold={80}
            icon={<Droplets className="w-5 h-5" />}
            color="bg-cyan-500"
          />
          <AQIMetric
            label="MQ135"
            value={metrics.mq135}
            unit="ppm"
            threshold={500}
            icon={<Wind className="w-5 h-5" />}
            color="bg-red-500"
          />
          <AQIMetric
            label="AQI"
            value={metrics.aqi}
            unit="index"
            threshold={thresholds.aqi}
            icon={<AlertCircle className="w-5 h-5" />}
            color="bg-purple-500"
          />
        </div>
      </div>

      {/* Chart */}
      {history.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold mb-4 text-slate-200">AQI History</h2>
          <AirQualityChart data={history} />
        </div>
      )}
    </div>
  )
}
