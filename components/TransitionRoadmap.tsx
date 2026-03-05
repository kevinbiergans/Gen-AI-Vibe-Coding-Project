
import React from 'react';
import { motion } from 'motion/react';
import { 
  Database, 
  Lock, 
  CreditCard, 
  Bell, 
  Map, 
  Cpu, 
  Cloud, 
  BarChart3, 
  Globe,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

const RoadmapItem: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  tasks: string[];
  priority: 'High' | 'Medium' | 'Low';
}> = ({ icon, title, description, tasks, priority }) => (
  <div className="border-b border-gray-200 py-6 hover:bg-gray-50 transition-colors group">
    <div className="flex items-start gap-4">
      <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-blue-100 transition-colors">
        {icon}
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <span className={`px-2 py-1 text-xs font-mono rounded-full ${
            priority === 'High' ? 'bg-red-100 text-red-700' : 
            priority === 'Medium' ? 'bg-yellow-100 text-yellow-700' : 
            'bg-green-100 text-green-700'
          }`}>
            {priority} Priority
          </span>
        </div>
        <p className="text-gray-600 mb-4 text-sm leading-relaxed">{description}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {tasks.map((task, i) => (
            <div key={i} className="flex items-center gap-2 text-xs text-gray-500 font-mono">
              <div className="w-1 h-1 bg-gray-400 rounded-full" />
              {task}
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const TransitionRoadmap: React.FC = () => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto bg-white shadow-sm border border-gray-200 rounded-xl overflow-hidden"
    >
      <div className="bg-gray-900 text-white p-8">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl font-bold tracking-tight">Transition Roadmap</h1>
          <div className="px-3 py-1 bg-blue-500/20 border border-blue-500/30 rounded text-blue-400 text-xs font-mono">
            v1.0.0-PROD_SPEC
          </div>
        </div>
        <p className="text-gray-400 max-w-2xl">
          This document outlines the technical requirements for transitioning the Furnish Forward 
          prototype into a production-ready web application. Prepared for the CSE Student Intern.
        </p>
      </div>

      <div className="p-8">
        <div className="grid grid-cols-1 gap-0">
          <RoadmapItem 
            icon={<Database className="w-5 h-5 text-blue-600" />}
            title="Database & Persistence"
            description="Migrate from local state and mock data to a robust relational database."
            priority="High"
            tasks={[
              "Design schema for Submissions, Items, and Users",
              "Implement PostgreSQL/Supabase backend",
              "Set up database migrations and seeding",
              "Create API endpoints for CRUD operations"
            ]}
          />

          <RoadmapItem 
            icon={<Lock className="w-5 h-5 text-purple-600" />}
            title="Authentication & RBAC"
            description="Secure the platform with role-based access control for customers and staff."
            priority="High"
            tasks={[
              "Implement JWT or Session-based auth",
              "Add OAuth (Google/Microsoft) for easy login",
              "Define roles: Customer, Ops, Admin",
              "Secure sensitive API routes"
            ]}
          />

          <RoadmapItem 
            icon={<Cpu className="w-5 h-5 text-emerald-600" />}
            title="Production AI Integration"
            description="Replace mock classification with live Gemini API calls for accurate item detection."
            priority="Medium"
            tasks={[
              "Integrate Gemini 2.0 Flash for image analysis",
              "Implement condition assessment logic",
              "Add handling flag detection (fragile, heavy)",
              "Optimize prompt engineering for better accuracy"
            ]}
          />

          <RoadmapItem 
            icon={<CreditCard className="w-5 h-5 text-orange-600" />}
            title="Payment Gateway"
            description="Enable secure online payments for removal services and resale items."
            priority="High"
            tasks={[
              "Integrate Stripe Checkout for service fees",
              "Implement webhook handlers for payment status",
              "Add automated invoicing and receipts",
              "Support multiple payment methods"
            ]}
          />

          <RoadmapItem 
            icon={<Map className="w-5 h-5 text-indigo-600" />}
            title="Advanced Logistics & Maps"
            description="Upgrade route planning with real-time data and interactive maps."
            priority="Medium"
            tasks={[
              "Integrate Google Maps Platform API",
              "Implement real-time traffic-aware routing",
              "Add interactive map for Ops Dashboard",
              "Calculate accurate ETAs for customers"
            ]}
          />

          <RoadmapItem 
            icon={<Cloud className="w-5 h-5 text-sky-600" />}
            title="Cloud Infrastructure"
            description="Deploy the application on scalable cloud services with proper monitoring."
            priority="High"
            tasks={[
              "Set up S3/Cloudinary for image storage",
              "Configure CI/CD pipelines (GitHub Actions)",
              "Implement error tracking (Sentry)",
              "Set up logging and performance monitoring"
            ]}
          />

          <RoadmapItem 
            icon={<Bell className="w-5 h-5 text-red-600" />}
            title="Automated Notifications"
            description="Keep users informed with timely email and SMS updates."
            priority="Medium"
            tasks={[
              "Integrate SendGrid for email notifications",
              "Add Twilio for SMS pickup alerts",
              "Implement status-triggered notification logic",
              "Create email templates for quotes and receipts"
            ]}
          />

          <RoadmapItem 
            icon={<Globe className="w-5 h-5 text-teal-600" />}
            title="SEO & Public Presence"
            description="Optimize the customer-facing portal for search engines and performance."
            priority="Low"
            tasks={[
              "Implement Server-Side Rendering (Next.js)",
              "Add Meta tags and JSON-LD for SEO",
              "Optimize image loading and LCP",
              "Set up Google Search Console"
            ]}
          />
        </div>

        <div className="mt-12 p-6 bg-blue-50 rounded-xl border border-blue-100">
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-blue-900">Next Steps for Intern</h2>
          </div>
          <ul className="space-y-3">
            <li className="flex items-center gap-2 text-blue-800">
              <ArrowRight className="w-4 h-4" />
              <span>Review the current codebase and identify all mock services.</span>
            </li>
            <li className="flex items-center gap-2 text-blue-800">
              <ArrowRight className="w-4 h-4" />
              <span>Set up a local PostgreSQL instance for database development.</span>
            </li>
            <li className="flex items-center gap-2 text-blue-800">
              <ArrowRight className="w-4 h-4" />
              <span>Register for Gemini API and Google Maps API keys.</span>
            </li>
          </ul>
        </div>
      </div>
    </motion.div>
  );
};

export default TransitionRoadmap;
