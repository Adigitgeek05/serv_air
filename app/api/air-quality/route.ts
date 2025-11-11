import { type NextRequest, NextResponse } from "next/server"

// Store the latest device data in memory
let latestDeviceData: any = {
  temperature: 25,
  humidity: 60,
  mq135: 250,
  pm25: 15,
  pm10: 35,
  timestamp: new Date().toISOString(),
}

export async function GET(request: NextRequest) {
  try {
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL

    if (backendUrl) {
      console.log("[v0] Attempting to fetch from backend:", backendUrl)
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 5000)

        const response = await fetch(`${backendUrl}/api/data`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          signal: controller.signal,
        })

        clearTimeout(timeoutId)

        if (response.ok) {
          const data = await response.json()
          console.log("[v0] Backend data received:", data)
          // Handle both response formats and ensure timestamp
          latestDeviceData = {
            temperature: data.temperature,
            humidity: data.humidity,
            mq135: data.mq135,
            pm25: data.pm25,
            pm10: data.pm10,
            timestamp: data.timestamp || new Date().toISOString()
          }
          return NextResponse.json(latestDeviceData)
        } else {
          const errorText = await response.text()
          console.warn(`[v0] Backend returned ${response.status}:`, errorText)
        }
      } catch (error) {
        if (error instanceof Error) {
          if (error.name === 'AbortError') {
            console.warn("[v0] Backend fetch timeout, using cached data")
          } else {
            console.warn("[v0] Backend fetch failed:", error.message)
          }
        }
      }
    } else {
      console.log(
        "[v0] NEXT_PUBLIC_BACKEND_URL not configured. Please set it in environment variables or send data via POST.",
      )
    }

    // Return cached data if backend fetch fails or is not configured
    console.log("[v0] Returning cached data:", latestDeviceData)
    return NextResponse.json(latestDeviceData)
  } catch (error) {
    console.error("[v0] Error in GET /api/air-quality:", error)
    return NextResponse.json(latestDeviceData)
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate data
    const { temperature, humidity, mq135, pm25, pm10 } = body

    if (
      temperature === undefined ||
      humidity === undefined ||
      mq135 === undefined ||
      pm25 === undefined ||
      pm10 === undefined
    ) {
      return NextResponse.json(
        { error: "Missing required fields: temperature, humidity, mq135, pm25, pm10" },
        { status: 400 },
      )
    }

    // Store the latest data
    latestDeviceData = {
      temperature: Number.parseFloat(temperature),
      humidity: Number.parseFloat(humidity),
      mq135: Number.parseFloat(mq135),
      pm25: Number.parseFloat(pm25),
      pm10: Number.parseFloat(pm10),
      timestamp: new Date().toISOString(),
    }

    console.log("[v0] Device data received successfully:", latestDeviceData)

    return NextResponse.json({
      message: "Data received successfully",
      data: latestDeviceData,
    })
  } catch (error) {
    console.error("[v0] Error processing device data:", error)
    return NextResponse.json({ error: "Failed to process device data" }, { status: 400 })
  }
}