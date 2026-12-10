"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

interface LiveWeatherPanelProps {
  latitude: number;
  longitude: number;
}

interface WeatherSnapshot {
  temperatureC: number;
  precipitationMm: number;
  windSpeedKmh: number;
  weatherCode: number;
  observedAt: string;
}

const seededWeather: WeatherSnapshot = {
  temperatureC: 28,
  precipitationMm: 0,
  windSpeedKmh: 9,
  weatherCode: 2,
  observedAt: "Scenario baseline",
};

const OpenMeteoResponseSchema = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    precipitation: z.number(),
    wind_speed_10m: z.number(),
    weather_code: z.number().int(),
  }),
});

function weatherDescription(code: number): string {
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorm";
}

export function LiveWeatherPanel({ latitude, longitude }: LiveWeatherPanelProps) {
  const [weather, setWeather] = useState<WeatherSnapshot>(seededWeather);
  const [source, setSource] = useState<"live" | "seeded">("seeded");

  useEffect(() => {
    let active = true;
    const refreshId = window.setInterval(() => void loadWeather(), 10 * 60 * 1000);
    let timeoutId: number | undefined;

    const loadWeather = async () => {
      const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        current: "temperature_2m,precipitation,wind_speed_10m,weather_code",
        timezone: "auto",
      });
      const controller = new AbortController();
      timeoutId = window.setTimeout(() => controller.abort(), 5_000);

      try {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
        const parsed = OpenMeteoResponseSchema.safeParse(await response.json());
        if (!parsed.success) throw new Error("Invalid weather response");

        if (active) {
          setWeather({
            temperatureC: parsed.data.current.temperature_2m,
            precipitationMm: parsed.data.current.precipitation,
            windSpeedKmh: parsed.data.current.wind_speed_10m,
            weatherCode: parsed.data.current.weather_code,
            observedAt: parsed.data.current.time,
          });
          setSource("live");
        }
      } catch {
        if (active) {
          setWeather(seededWeather);
          setSource("seeded");
        }
      } finally {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      }
    };

    void loadWeather();


    return () => {
      active = false;
      if (refreshId !== undefined) window.clearInterval(refreshId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [latitude, longitude]);

  return (
    <section
      aria-labelledby="live-weather-heading"
      className="rounded-[3px] border border-[#00e5ff]/30 bg-[#020814]/85 p-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3
            id="live-weather-heading"
            className="font-display text-[10px] font-bold tracking-[0.16em] text-[#00e5ff]"
          >
            LIVE WEATHER
          </h3>
          <p className="mt-0.5 font-mono text-[9px] text-[#a7c4cd]">
            {weather.observedAt}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-bold ${
            source === "live"
              ? "border-[#00ff9d]/50 bg-[#00ff9d]/10 text-[#00ff9d]"
              : "border-[#ffb300]/50 bg-[#ffb300]/10 text-[#ffb300]"
          }`}
        >
          SOURCE: {source === "live" ? "OPEN-METEO" : "SEEDED FALLBACK"}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-center">
        <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/75 p-1.5">
          <div className="text-[9px] text-[#a7c4cd]">TEMP</div>
          <div className="text-xs font-bold text-[#c8f7ff]">{weather.temperatureC.toFixed(1)}°C</div>
        </div>
        <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/75 p-1.5">
          <div className="text-[9px] text-[#a7c4cd]">RAIN</div>
          <div className="text-xs font-bold text-[#c8f7ff]">{weather.precipitationMm.toFixed(1)} mm</div>
        </div>
        <div className="rounded-[2px] border border-[#00e5ff]/20 bg-[#02060d]/75 p-1.5">
          <div className="text-[9px] text-[#a7c4cd]">WIND</div>
          <div className="text-xs font-bold text-[#c8f7ff]">{weather.windSpeedKmh.toFixed(0)} km/h</div>
        </div>
      </div>
      <p className="mt-1.5 font-mono text-[10px] text-[#c8f7ff]">
        {weatherDescription(weather.weatherCode)}
      </p>
    </section>
  );
}


