// src/App.tsx
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Analysis from './pages/Analysis';
import LearningRoadmap from './pages/LearningRoadmap';
import Portfolio from './pages/Portfolio';
import MockInterview from './pages/MockInterview';
import ApplicationTracker from './pages/ApplicationTracker';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app-container">
        <Sidebar />
        <div className="main-content">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/analysis" element={<Analysis />} />
            <Route path="/learning-roadmap" element={<LearningRoadmap />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/mock-interview" element={<MockInterview />} />
            <Route path="/applications" element={<ApplicationTracker />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;
