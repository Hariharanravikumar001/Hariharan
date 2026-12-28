import { TABLES } from '../config/constants';
import type { DataStoreDriver } from './datastore';

export async function ensureSeedData(ds: DataStoreDriver): Promise<{ seeded: string[] }> {
  const seeded: string[] = [];

  const profileRows = await ds.listAll(TABLES.SITE_PROFILE);
  if (profileRows.length === 0) {
    await ds.insert(TABLES.SITE_PROFILE, {
      profile_key: 'primary',
      full_name: 'Hariharan',
      headline: 'Solving Technical Problems. Building Reliable Digital Experiences.',
      primary_role: 'Technical Support & Product Support Engineer',
      animated_roles_json: JSON.stringify([
        'Technical Support & Product Support Engineer',
        'IT Support & Service Desk Engineer',
        'Full Stack & React Web Developer',
      ]),
      intro_text:
        'Computer Science and Engineering graduate interested in technical troubleshooting, application support, root cause analysis and building reliable software solutions.',
      about_summary:
        'I am a 2026 Computer Science and Engineering graduate focused on Technical Support, Product Support, and IT Service Desk engineering, with secondary Full Stack Development skills in React, TypeScript, Node.js, and Zoho Catalyst. I focus on structured issue reproduction, log and API diagnostics, root cause analysis, and translating recurring technical problems into clear documentation and reliable fixes.',
      career_objectives:
        'Targeting Technical Support Engineer, Product Support Engineer, IT Support Engineer, Help Desk Engineer, and Service Desk Engineer roles where systematic troubleshooting and customer communication drive reliable product experiences, with Full Stack Web Development as a complementary engineering capability.',
      technical_interests:
        'Technical troubleshooting, root cause analysis, incident and SLA workflows, Windows & identity/access fundamentals, Zoho ecosystem integrations (Zoho Desk, Catalyst, CRM, Assist), REST API diagnostics, and React + TypeScript development.',
      strengths_json: JSON.stringify({
        strengths: [
          'Structured issue reproduction and root cause analysis across UI, API, and server logs',
          'Clear, calm communication for end-user guidance, escalations, and knowledge base writing',
          'IT support fundamentals covering Windows, identity & access control, and networking',
          'Full stack web engineering with React, TypeScript, Node.js, Express, and Zoho Catalyst',
        ],
        highlights: [
          {
            icon: 'wrench',
            title: 'Technical Troubleshooting',
            description:
              'Reproducing user-reported defects step by step across browser UI, REST APIs, and server logs to isolate root causes.',
          },
          {
            icon: 'headphones',
            title: 'Product and Application Support',
            description:
              'Managing customer tickets, SLA targets, structured escalations, and clear documentation for web and SaaS products.',
          },
          {
            icon: 'server',
            title: 'IT Infrastructure Support',
            description:
              'Supporting Windows 10/11, Active Directory, Entra ID, MFA, SSO, and TCP/IP, DNS, DHCP, and VPN fundamentals.',
          },
          {
            icon: 'code',
            title: 'Full Stack Development',
            description:
              'Building dependable web applications and support tooling with React, TypeScript, Node.js, Express, and Zoho Catalyst.',
          },
        ],
      }),
      learning_journey_json: JSON.stringify([
        {
          period: '2022 – 2026',
          title: 'Computer Science and Engineering Graduate (2026)',
          focus_area: 'Operating Systems, Computer Networks, DBMS & Software Engineering',
          description:
            'Built academic foundations in operating systems, TCP/IP networking, database systems, and web application engineering.',
        },
        {
          period: '2025 – 2026',
          title: 'ITDesk Pro — Internal IT Help Desk & Infrastructure Support System',
          focus_area: 'Internal IT Operations, Assets & Access Management',
          description:
            'Built an internal organizational IT help desk platform for employee incidents, service requests, hardware/software assets, and RBAC workflows on Zoho Catalyst.',
        },
        {
          period: '2026',
          title: 'TechCare 360 — External Customer Support & ITSM Platform',
          focus_area: 'Customer Support, SLA Monitoring & Escalations',
          description:
            'Built a customer-facing support platform focused on external ticket lifecycles, SLA breach sweeps, recurring problem correlation, and Zoho ecosystem adapters.',
        },
      ]),
      email: 'hariharanravikumar2022@gmail.com',
      phone: '',
      whatsapp_url: '',
      linkedin_url: '',
      github_url: 'https://github.com/Hariharanravikumar001',
      location: '',
      avatar_object_key: '',
      is_published: true,
    });
    seeded.push(TABLES.SITE_PROFILE);
  }

  const settingsRows = (await ds.listAll(TABLES.SITE_SETTINGS)).filter(
    (r) => String(r.setting_key || '') !== 'admin_auth'
  );
  if (settingsRows.length === 0) {
    await ds.insert(TABLES.SITE_SETTINGS, {
      setting_key: 'default',
      theme_mode: 'light',
      accent_color: 'blue',
      section_order_json: JSON.stringify([
        { id: 'hero', label: 'Hero', visible: true },
        { id: 'highlights', label: 'Features & Highlights', visible: true },
        { id: 'about', label: 'About & Education', visible: true },
        { id: 'skills', label: 'Technical Skills', visible: true },
        { id: 'projects', label: 'Featured Projects', visible: true },
        { id: 'certifications', label: 'Certifications', visible: true },
        { id: 'resumes', label: 'Resumes', visible: true },
        { id: 'contact', label: 'Contact', visible: true },
      ]),
      footer_text: '© 2026 Hariharan. Built on Zoho Catalyst.',
      seo_title: 'Hariharan | Technical Support & Product Support Engineer',
      seo_description:
        'Portfolio of Hariharan — Computer Science and Engineering Graduate (2026) targeting Technical Support Engineer and Product Support Engineer roles, with Full Stack Development skills.',
      canonical_url: '',
      og_title: 'Hariharan | Technical Support & Product Support Engineer',
      og_description:
        'Solving Technical Problems. Building Reliable Digital Experiences. Explore support case studies (TechCare 360 & ITDesk Pro), technical skills, and resumes.',
      og_image_key: '',
      indexing_enabled: true,
      email_sender_name: 'Hariharan Portfolio',
      email_reply_to: 'hariharanravikumar2022@gmail.com',
      email_provider: 'none',
    });
    seeded.push(TABLES.SITE_SETTINGS);
  }

  const categoryRows = await ds.listAll(TABLES.SKILL_CATEGORIES);
  if (categoryRows.length === 0) {
    const categories = [
      {
        slug: 'technical-support',
        name: 'Technical Support',
        description:
          'Diagnosing software issues, reproducing defects, managing SLAs and escalations, and documenting clear solutions.',
        display_order: 1,
      },
      {
        slug: 'it-infrastructure',
        name: 'IT Infrastructure',
        description:
          'Workstation and server fundamentals, identity and access controls, and core networking diagnostics.',
        display_order: 2,
      },
      {
        slug: 'zoho-ecosystem',
        name: 'Zoho Ecosystem',
        description:
          'Building, supporting, and integrating workflows across Zoho Catalyst and Zoho business and support products.',
        display_order: 3,
      },
      {
        slug: 'development',
        name: 'Development',
        description:
          'Secondary full stack web development capabilities used to build reliable support systems and web apps.',
        display_order: 4,
      },
      {
        slug: 'customer-support',
        name: 'Customer Support',
        description:
          'Clear customer communication, structured de-escalation, product walkthroughs, and self-service guides.',
        display_order: 5,
      },
    ];
    for (const c of categories) {
      await ds.insert(TABLES.SKILL_CATEGORIES, { ...c, is_published: true });
    }
    seeded.push(TABLES.SKILL_CATEGORIES);
  }

  const skillRows = await ds.listAll(TABLES.SKILLS);
  if (skillRows.length === 0) {
    const skillsData: Array<{
      category_slug: string;
      name: string;
      description: string;
      is_featured: boolean;
      project_slugs: string[];
    }> = [
      // Category A: Technical Support
      {
        category_slug: 'technical-support',
        name: 'Technical Troubleshooting',
        description: 'Isolating defects across UI state, REST API responses, authentication, and backend logs.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'technical-support',
        name: 'Root Cause Analysis',
        description: 'Tracing recurring symptoms to underlying code, configuration, or integration causes.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'technical-support',
        name: 'Incident Management',
        description: 'Classifying severity, triaging active outages, and tracking restoration steps.',
        is_featured: true,
        project_slugs: ['itdesk-pro', 'techcare-360'],
      },
      {
        category_slug: 'technical-support',
        name: 'Problem Management',
        description: 'Linking repeat incidents to root problem records and permanent preventive fixes.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'technical-support',
        name: 'Ticket Management',
        description: 'End-to-end intake, categorization, status transitions, and resolution verification.',
        is_featured: false,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'technical-support',
        name: 'SLA Management',
        description: 'Tracking response/resolution targets and warning/breach threshold escalations.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'technical-support',
        name: 'Escalation Management',
        description: 'Packaging reproduction steps, logs, and impact notes for L2/L3 engineering handoffs.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'technical-support',
        name: 'Application Support',
        description: 'Supporting SaaS workflows, permissions, data exports, and user configuration issues.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'technical-support',
        name: 'Integration Support',
        description: 'Diagnosing webhook failures, OAuth token issues, CORS errors, and API payload mismatches.',
        is_featured: true,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'technical-support',
        name: 'Technical Documentation',
        description: 'Writing clear runbooks, architecture notes, and user-facing troubleshooting guides.',
        is_featured: false,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },

      // Category B: IT Infrastructure
      {
        category_slug: 'it-infrastructure',
        name: 'Windows 10/11',
        description: 'Workstation setup, OS troubleshooting, permissions, and endpoint connectivity diagnostics.',
        is_featured: true,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'Windows Server',
        description: 'Foundational server services, role concepts, and administrative diagnostics.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'Active Directory',
        description: 'Directory accounts, security groups, organizational units, and access concepts.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'Microsoft Entra ID',
        description: 'Cloud identity management, user provisioning, and conditional access concepts.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'MFA',
        description: 'Multi-factor authentication setup, verification troubleshooting, and recovery flows.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'SSO',
        description: 'Single sign-on concepts, session token validation, and login flow diagnostics.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'DNS',
        description: 'Name resolution verification, record lookups, and domain connectivity checks.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'DHCP',
        description: 'Dynamic IP addressing concepts and local network lease diagnostics.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'TCP/IP',
        description: 'Layered network diagnostics using ping, traceroute, port checks, and HTTP inspection.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },
      {
        category_slug: 'it-infrastructure',
        name: 'VPN',
        description: 'Remote access connectivity troubleshooting and DNS/routing checks.',
        is_featured: false,
        project_slugs: ['itdesk-pro'],
      },

      // Category C: Zoho Ecosystem
      {
        category_slug: 'zoho-ecosystem',
        name: 'Zoho Desk',
        description: 'Ticketing workflows, SLA policies, and customer support integration patterns.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'zoho-ecosystem',
        name: 'Zoho CRM',
        description: 'Customer context syncing, contact/account mapping, and support data flows.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'zoho-ecosystem',
        name: 'Zoho Catalyst',
        description: 'Serverless Functions, Data Store, File Store/Stratus, Authentication, and Hosting.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'zoho-ecosystem',
        name: 'Zoho Analytics',
        description: 'Support KPI tracking, SLA reporting, and operational dashboard integration design.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'zoho-ecosystem',
        name: 'Zoho Books',
        description: 'Familiarity with billing, customer accounts, and support-related accounting workflows.',
        is_featured: false,
        project_slugs: [],
      },
      {
        category_slug: 'zoho-ecosystem',
        name: 'Zoho Assist',
        description: 'Remote troubleshooting session workflows and technician-guided issue resolution.',
        is_featured: false,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'zoho-ecosystem',
        name: 'Zoho Mail',
        description: 'Business email workflows, sender verification, and automated support notifications.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },

      // Category D: Development
      {
        category_slug: 'development',
        name: 'HTML',
        description: 'Semantic, accessible markup and structured page hierarchy.',
        is_featured: false,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'CSS',
        description: 'Responsive layouts, Tailwind CSS utility systems, and cross-browser styling.',
        is_featured: false,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'JavaScript',
        description: 'Modern client-side and server-side application logic.',
        is_featured: false,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'TypeScript',
        description: 'End-to-end strict type safety across React interfaces and Node.js APIs.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'React',
        description: 'Component-based web applications with accessible routing and clean state handling.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'Angular',
        description: 'Foundational knowledge of Angular SPA modules and TypeScript components.',
        is_featured: false,
        project_slugs: [],
      },
      {
        category_slug: 'development',
        name: 'Node.js',
        description: 'Serverless APIs, scheduled cron workers, and backend request processing.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'Express.js',
        description: 'REST API routing, authentication guards, validation middleware, and error handling.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'PHP',
        description: 'Server-side web scripting fundamentals and form/database handling.',
        is_featured: false,
        project_slugs: [],
      },
      {
        category_slug: 'development',
        name: 'REST APIs',
        description: 'Designing, securing, consuming, and troubleshooting HTTP JSON APIs.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
      {
        category_slug: 'development',
        name: 'Postman',
        description: 'Inspecting request headers, auth tokens, status codes, and API payloads.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },

      // Category E: Customer Support
      {
        category_slug: 'customer-support',
        name: 'Email Support',
        description: 'Writing structured, empathetic, and clear technical responses via email.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'customer-support',
        name: 'Chat Support',
        description: 'Fast, clear real-time issue scoping and guided troubleshooting over chat.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'customer-support',
        name: 'Phone Support',
        description: 'Active listening, calm verbal walkthroughs, and concise call follow-up summaries.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'customer-support',
        name: 'Customer Communication',
        description: 'Explaining technical root causes and workarounds in plain, non-jargon language.',
        is_featured: true,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'customer-support',
        name: 'Customer De-escalation',
        description: 'Acknowledging urgency calmly, setting realistic expectations, and owning next steps.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'customer-support',
        name: 'Product Demonstrations',
        description: 'Walking users through product features, setups, and diagnostic steps.',
        is_featured: false,
        project_slugs: ['techcare-360'],
      },
      {
        category_slug: 'customer-support',
        name: 'Knowledge Base Management',
        description: 'Creating searchable self-service articles and step-by-step fix guides.',
        is_featured: true,
        project_slugs: ['techcare-360', 'itdesk-pro'],
      },
    ];

    let order = 1;
    for (const s of skillsData) {
      await ds.insert(TABLES.SKILLS, {
        category_slug: s.category_slug,
        name: s.name,
        description: s.description,
        is_featured: s.is_featured,
        display_order: order++,
        project_slugs_json: JSON.stringify(s.project_slugs),
        is_published: true,
      });
    }
    seeded.push(TABLES.SKILLS);
  }

  const projectRows = await ds.listAll(TABLES.PROJECTS);
  if (projectRows.length === 0) {
    await ds.insert(TABLES.PROJECTS, {
      slug: 'techcare-360',
      title: 'TechCare 360 — Intelligent IT Service Management & Customer Support Platform',
      category: 'Product Support',
      categories_json: JSON.stringify([
        'Product Support',
        'Technical Support',
        'Full Stack Development',
        'Zoho Ecosystem',
      ]),
      summary:
        'A customer-facing support platform for managing customer tickets, product issues, support operations, SLAs, escalations, and customer communication.',
      problem_statement:
        'External customer support teams often lose track of SLAs, escalation context, and recurring product bugs when customer emails, account data, and engineering handoffs live in separate tools.',
      proposed_solution:
        'Built an API-first customer support and ITSM platform on Zoho Catalyst that centralizes external ticket intake, automated SLA threshold monitoring, problem correlation, and resilient integration syncs.',
      my_contribution:
        'Designed the 6-role support workflow and 16 functional modules, built the React + TypeScript + Tailwind frontend, implemented the Catalyst Advanced I/O Express API (techcare_api), scheduled SLA sweep cron (sla_monitor_cron), and async retry worker (sync_worker).',
      architecture_notes: JSON.stringify({
        notes:
          'React + TypeScript SPA communicates over REST with techcare_api (Catalyst Advanced I/O Express), backed by Catalyst Data Store, sla_monitor_cron for periodic 70%/85%/100% SLA breach evaluations, and sync_worker for async Zoho CRM/Analytics retries.',
        objectives: [
          'Provide external customers and support agents with one unified ticket and escalation lifecycle.',
          'Detect approaching SLA deadlines before breaches occur via scheduled threshold sweeps.',
          'Prevent transient external API outages from blocking or dropping customer ticket updates.',
          'Correlate repeated customer incidents into product problem records for engineering handoff.',
        ],
        troubleshooting_approach:
          'Separates synchronous ticket persistence from external Zoho integrations, logs every sync failure into a retry queue, and preserves full reproduction context and customer-safe notes vs. internal diagnostic notes.',
      }),
      tech_stack_json: JSON.stringify([
        'React',
        'TypeScript',
        'Tailwind CSS',
        'Zoho Catalyst',
        'Node.js',
        'Express.js',
        'Catalyst Data Store',
        'Catalyst Cron & Job Functions',
        'Zoho Ecosystem Adapters',
      ]),
      features_json: JSON.stringify([
        { title: 'External customer ticket intake and lifecycle tracking', status: 'completed' },
        { title: 'Role-based support and customer success dashboards (6 roles)', status: 'completed' },
        { title: 'Automated SLA threshold monitoring (70% / 85% / 100% sweeps)', status: 'in_progress' },
        { title: 'Recurring product problem linking and escalation handoffs', status: 'in_progress' },
        { title: 'Live production Zoho Desk / CRM webhook synchronization', status: 'planned' },
      ]),
      challenges_json: JSON.stringify([
        'Preventing duplicate SLA escalation alerts across repeated scheduled cron runs.',
        'Ensuring external Zoho API timeouts do not lose authoritative ticket state changes.',
        'Keeping internal engineering diagnostics separated from customer-facing updates.',
      ]),
      troubleshooting_examples_json: JSON.stringify([
        {
          issue: 'Transient CRM or Analytics sync failures during ticket updates',
          root_cause:
            'External API timeouts or unconfigured OAuth credentials blocking synchronous request paths.',
          resolution:
            'Saved authoritative ticket updates to Catalyst Data Store first and offloaded external syncs to the async sync_worker retry queue.',
        },
        {
          issue: 'False SLA breach alerts when waiting on customer replies',
          root_cause:
            'SLA countdown timers continued running while tickets were in awaiting-customer states.',
          resolution:
            'Updated sla_monitor_cron evaluation rules to pause SLA clock windows during pending-customer states.',
        },
      ]),
      github_url: '',
      demo_url: 'https://tech360-60091650180.catalystserverless.in/app/index.html',
      project_status: 'In Development',
      is_featured: true,
      is_published: true,
      display_order: 1,
    });

    await ds.insert(TABLES.PROJECTS, {
      slug: 'itdesk-pro',
      title: 'ITDesk Pro — IT Help Desk & Infrastructure Support System',
      category: 'IT Help Desk',
      categories_json: JSON.stringify([
        'IT Help Desk',
        'Technical Support',
        'Full Stack Development',
        'Web Development',
        'Zoho Ecosystem',
      ]),
      summary:
        'An internal IT service management platform for employee incidents, service requests, IT assets, devices, access requests, and infrastructure operations.',
      problem_statement:
        'Internal IT support teams need clear separation from external customer support so employee hardware assets, access provisioning, internal SOPs, and multi-tenant organization boundaries remain strictly controlled.',
      proposed_solution:
        'Built a multi-tenant internal IT help desk platform with strict organization-level RBAC, a 34-table Data Store schema covering incidents, service requests, and CMDB assets, protected evidence storage, and scheduled IT maintenance alerts.',
      my_contribution:
        'Architected the 34-table Catalyst Data Store schema and RBAC permission matrix, developed the Express + TypeScript API (itdesk_api) with Zod validation, built the background cron (itdesk_cron), and implemented the React 19 + TypeScript frontend.',
      architecture_notes: JSON.stringify({
        notes:
          'Zero-trust backend architecture where every API request validates session identity, tenant org_id ownership, and granular RBAC permissions before querying Catalyst Data Store or streaming protected attachments.',
        objectives: [
          'Separate internal employee IT incidents and asset operations cleanly from external customer support.',
          'Track laptops, peripherals, software licenses, and asset dependencies in a unified CMDB.',
          'Enforce least-privilege access requests and multi-tenant isolation at the API layer.',
          'Automate maintenance reminders, SLA checks, and contract expiry notifications.',
        ],
        troubleshooting_approach:
          'Uses server-side tenant scope middleware, Zod payload validation, and structured audit logs to isolate permission errors, attachment validation issues, and asset-to-incident dependencies quickly.',
      }),
      tech_stack_json: JSON.stringify([
        'React',
        'TypeScript',
        'Vite',
        'Bootstrap',
        'Lucide React',
        'Zoho Catalyst',
        'Node.js',
        'Express.js',
        'Zod',
        'Catalyst Data Store',
        'Vitest',
      ]),
      features_json: JSON.stringify([
        { title: 'Employee IT incident and service request workflows', status: 'completed' },
        { title: 'Server-side RBAC and multi-tenant org_id isolation', status: 'completed' },
        { title: 'Hardware and IT asset CMDB dependency records', status: 'completed' },
        { title: 'Scheduled IT cron for SLA and contract expiry checks', status: 'in_progress' },
        { title: 'Automated directory sync with Microsoft Entra ID', status: 'planned' },
      ]),
      challenges_json: JSON.stringify([
        'Enforcing strict row-level org_id isolation on every multi-tenant read and write.',
        'Preventing privilege escalation between public signup and invited internal technicians.',
        'Reporting honest adapter health status when external integrations are not configured.',
      ]),
      troubleshooting_examples_json: JSON.stringify([
        {
          issue: 'Preventing cross-organization data access in multi-tenant API routes',
          root_cause:
            'Client-supplied organization identifiers or UI route guards cannot be trusted for isolation.',
          resolution:
            'Implemented requireTenantScope and requirePermission middleware on every backend route to verify org_id ownership.',
        },
        {
          issue: 'Securing SOP documents and ticket evidence uploads',
          root_cause:
            'Unvalidated file uploads or public bucket URLs expose internal IT documentation.',
          resolution:
            'Routed uploads through backend file validation and protected storage access checks.',
        },
      ]),
      github_url: '',
      demo_url: 'https://itdeskpro-60091650180.development.catalystserverless.in/app/index.html',
      project_status: 'In Development',
      is_featured: true,
      is_published: true,
      display_order: 2,
    });
    seeded.push(TABLES.PROJECTS);
  }

  const educationRows = await ds.listAll(TABLES.EDUCATION);
  if (educationRows.length === 0) {
    await ds.insert(TABLES.EDUCATION, {
      degree: 'B.E. / B.Tech in Computer Science and Engineering',
      department: 'Computer Science and Engineering',
      college: '',
      university: '',
      graduation_year: '2026',
      achievements_json: JSON.stringify([]),
      coursework_json: JSON.stringify([
        'Operating Systems',
        'Computer Networks (TCP/IP, DNS, DHCP)',
        'Database Management Systems',
        'Software Engineering',
        'Web Technologies',
      ]),
      display_order: 1,
      is_published: true,
    });
    seeded.push(TABLES.EDUCATION);
  }

  const experienceRows = await ds.listAll(TABLES.EXPERIENCE);
  if (experienceRows.length === 0) {
    await ds.insert(TABLES.EXPERIENCE, {
      record_type: 'Academic Project',
      title: 'ITDesk Pro — Internal IT Help Desk & Infrastructure Support Platform',
      organization: 'Self-Directed Engineering Project',
      location: 'Zoho Catalyst',
      start_date: '2026',
      end_date: '2026',
      is_current: true,
      description:
        'Designed and implemented an internal organizational ITSM & infrastructure support platform with incident management, IT asset CMDB, and access management.',
      highlights_json: JSON.stringify([
        'Built strict RBAC & tenant isolation middleware in Express + TypeScript',
        'Designed 34-table Catalyst Data Store schema and automated SLA cron workflows',
      ]),
      display_order: 1,
      is_published: true,
    });
    await ds.insert(TABLES.EXPERIENCE, {
      record_type: 'Academic Project',
      title: 'TechCare 360 — Customer Product Support & ITSM Platform',
      organization: 'Self-Directed Engineering Project',
      location: 'Zoho Catalyst',
      start_date: '2026',
      end_date: '2026',
      is_current: true,
      description:
        'Designed and developed a customer-facing product support platform focused on external ticket lifecycles, SLA breach monitoring, problem management, and Zoho ecosystem integrations.',
      highlights_json: JSON.stringify([
        'Implemented SLA monitor cron and async retry sync worker functions',
        'Built 6 role-specific support dashboards in React, TypeScript & Tailwind CSS',
      ]),
      display_order: 2,
      is_published: true,
    });
    seeded.push(TABLES.EXPERIENCE);
  }

  const resumeRows = await ds.listAll(TABLES.RESUMES);
  if (resumeRows.length === 0) {
    const now = new Date().toISOString();
    const defaultResumes = [
      {
        slug: 'technical-support-engineer-resume',
        title: 'Technical Support Engineer Resume',
        category: 'Technical Support Engineer Resume',
        target_role: 'Technical Support Engineer',
        description:
          'Focused on technical troubleshooting, root cause analysis, incident management, SLA tracking, and IT infrastructure support.',
        current_object_key: 'builtin/technical-support-engineer.pdf',
        file_name: 'Hariharan_Technical_Support_Engineer_Resume.pdf',
        file_size_bytes: 2048,
        version_number: 1,
        download_count: 0,
        is_featured: true,
        is_recommended: true,
        is_published: true,
        display_order: 1,
        last_updated_at: now,
      },
      {
        slug: 'web-developer-resume',
        title: 'Web Developer Resume',
        category: 'React / Web Developer Resume',
        target_role: 'Web Developer',
        description:
          'Focused on React, TypeScript, Tailwind CSS, Node.js, Express.js, REST APIs, and Zoho Catalyst web applications.',
        current_object_key: 'builtin/web-developer.pdf',
        file_name: 'Hariharan_Web_Developer_Resume.pdf',
        file_size_bytes: 2048,
        version_number: 1,
        download_count: 0,
        is_featured: true,
        is_recommended: false,
        is_published: true,
        display_order: 2,
        last_updated_at: now,
      },
      {
        slug: 'product-support-engineer-resume',
        title: 'Product Support Engineer Resume',
        category: 'Product Support Engineer Resume',
        target_role: 'Product Support Engineer',
        description:
          'Focused on SaaS application support, API diagnostics, customer escalations, Zoho ecosystem workflows, and technical documentation.',
        current_object_key: 'builtin/product-support-engineer.pdf',
        file_name: 'Hariharan_Product_Support_Engineer_Resume.pdf',
        file_size_bytes: 2048,
        version_number: 1,
        download_count: 0,
        is_featured: true,
        is_recommended: false,
        is_published: true,
        display_order: 3,
        last_updated_at: now,
      },
    ];
    for (const r of defaultResumes) {
      await ds.insert(TABLES.RESUMES, r);
    }
    seeded.push(TABLES.RESUMES);
  }

  const templateRows = await ds.listAll(TABLES.EMAIL_TEMPLATES);
  if (templateRows.length === 0) {
    await ds.insert(TABLES.EMAIL_TEMPLATES, {
      template_key: 'admin_notification',
      name: 'Administrator Enquiry Notification',
      subject: '[Portfolio {{reference_id}}] {{enquiry_type}} from {{full_name}}',
      body_html:
        '<h2>New Portfolio Enquiry</h2><p><strong>Reference:</strong> {{reference_id}}</p><p><strong>Name:</strong> {{full_name}}</p><p><strong>Email:</strong> {{email}}</p><p><strong>Enquiry Type:</strong> {{enquiry_type}}</p><hr/><p>{{message}}</p>',
      body_text:
        'New Portfolio Enquiry\nReference: {{reference_id}}\nName: {{full_name}}\nEmail: {{email}}\nEnquiry Type: {{enquiry_type}}\n\n{{message}}',
      is_enabled: true,
    });
    await ds.insert(TABLES.EMAIL_TEMPLATES, {
      template_key: 'visitor_acknowledgement',
      name: 'Visitor Enquiry Acknowledgement',
      subject: 'Thank you for contacting Hariharan [Ref: {{reference_id}}]',
      body_html:
        '<p>Hello {{full_name}},</p><p>Thank you for reaching out regarding <strong>{{enquiry_type}}</strong>.</p><p>Your enquiry has been recorded with reference ID <strong>{{reference_id}}</strong>. I will review your message and respond promptly.</p><p>Best regards,<br/>Hariharan<br/>Technical Support &amp; Product Support Engineer</p>',
      body_text:
        'Hello {{full_name}},\n\nThank you for reaching out regarding {{enquiry_type}}. Your enquiry has been recorded with reference ID {{reference_id}}.\n\nBest regards,\nHariharan',
      is_enabled: true,
    });
    await ds.insert(TABLES.EMAIL_TEMPLATES, {
      template_key: 'admin_reply',
      name: 'Administrator Reply Template',
      subject: 'Re: {{enquiry_type}} [Ref: {{reference_id}}]',
      body_html: '<p>Hello {{full_name}},</p><p>{{reply_body}}</p><p>Best regards,<br/>Hariharan</p>',
      body_text: 'Hello {{full_name}},\n\n{{reply_body}}\n\nBest regards,\nHariharan',
      is_enabled: true,
    });
    seeded.push(TABLES.EMAIL_TEMPLATES);
  }

  return { seeded };
}
