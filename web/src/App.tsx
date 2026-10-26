// App.tsx

// Goal: The routes. Informative pages share Layout (nav + footer); the demo, setup and debug bench are full screen.

import { Navigate, Route, Routes } from 'react-router'
import './App.css'
import { Layout } from './site/Layout.tsx'
import { Home } from './pages/Home.tsx'
import { HowItWorks } from './pages/HowItWorks.tsx'
import { About } from './pages/About.tsx'
import { Privacy } from './pages/Privacy.tsx'
import { Setup } from './pages/Setup.tsx'
import { Demo } from './pages/Demo.tsx'
import { GazeDebug } from './ui/GazeDebug.tsx'
import { GazeProvider } from './gaze/GazeProvider.tsx'
import { CalibrationScreen } from './ui/CalibrationScreen.tsx'


export default function App() {
    return (
        <Routes>
            <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="how-it-works" element={<HowItWorks />} />
                <Route path="about" element={<About />} />
                <Route path="privacy" element={<Privacy />} />
            </Route>
            <Route path="setup" element={<Setup />} />

            {/* pages that use the camera share one tracker */}
            <Route element={<GazeProvider />}>
                <Route path="calibrate" element={<CalibrationScreen />} />
                <Route path="demo" element={<Demo />} />
            </Route>
            <Route path="debug" element={<GazeDebug />} />

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    )
}
