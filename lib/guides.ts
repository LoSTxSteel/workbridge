// The public help guides (/guides). Plain data so the list page and each guide page share it.
// Keep them in step with the app: when a feature changes, change its guide here.

export type GuideSection = { heading: string; text?: string[]; steps?: string[]; points?: string[] };
export type Guide = { slug: string; title: string; summary: string; group: string; plan?: string; sections: GuideSection[] };

export const GUIDE_GROUPS = ["Getting started", "Jobs and people", "Plant, vans and kit", "Money", "Your account"] as const;

export const GUIDES: Guide[] = [
  {
    slug: "getting-started",
    group: "Getting started",
    title: "Getting started",
    summary: "Sign up, get approved and set your business up in about 15 minutes.",
    sections: [
      { heading: "Create your account", steps: [
        "Go to Start free trial and enter your name, business name, work email and a password.",
        "Enter your Companies House number, or tick the box if you're a sole trader or partnership.",
        "Click the link in the email we send you to confirm your address.",
        "We check every new business before it goes live, usually the same working day. Your 14-day free trial starts when you're approved.",
      ] },
      { heading: "Set up your business", text: ["The first time you log in, a short setup screen asks for your address, phone, VAT number and bank details. These go on your quotes and invoices. You can change them later in Settings (except the business name, which support can change for you)."] },
      { heading: "Add your first records", steps: [
        "Add your customers, or import them from a spreadsheet (see Importing your data).",
        "Add your crew and subcontractors under Employees, with their tickets.",
        "Add your vans under Vehicles and anything you've got on hire under Plant hire.",
        "Create a job, put people and vans on it, and you're running.",
      ] },
      { heading: "Try it first", text: ["Click Demo at the top of the website to look around a sample firm with jobs, crew and invoices already filled in. Nothing you do there is saved."] },
    ],
  },
  {
    slug: "team-and-roles",
    group: "Getting started",
    title: "Your team and who sees what",
    summary: "Give staff their own login and control what each person can see.",
    sections: [
      { heading: "The four roles", points: [
        "Owner: everything, including billing, deleting the business and reopening completed jobs.",
        "Admin: everything day to day, including staff, money, quotes and invoices, but not billing or deleting the business.",
        "Manager: jobs, calendar, customers, crew, plant and vehicles, leave and expenses, without the money pages.",
        "Employee: only their own jobs, their calendar, their leave, their expenses and their reminders.",
      ] },
      { heading: "Give someone a login", steps: [
        "Open Employees and choose the person.",
        "Add their email address and save.",
        "Click Invite, choose what they can see, and send. They get an email to set their own password.",
        "To take access away, change their role to none, or mark them as left.",
      ] },
      { heading: "How many staff each plan allows", points: ["Starter: up to 5 staff.", "Professional: up to 20 staff.", "Business: no limit."] },
      { heading: "Lost phone or 2FA problems", text: ["If a team member loses the phone they use for two-step verification, an owner or admin can open their employee page and reset it. They'll set it up again at their next login."] },
    ],
  },
  {
    slug: "jobs",
    group: "Jobs and people",
    title: "Jobs",
    summary: "Track every job from quote to paid, with its team, plant, costs and profit in one place.",
    sections: [
      { heading: "Job stages", text: ["Each job is Planned, In progress, On hold, Completed or Cancelled. The Jobs page groups them by stage so you can see what's live at a glance."] },
      { heading: "The job page", points: [
        "Details: customer, site address, dates, agreed value and notes.",
        "Money: the agreed value, every cost logged against the job, money received and the profit so far.",
        "Team and vehicles: who's on the job, and which vans and hired machines are on site and since when.",
        "Documents: drawings, photos and paperwork for the job, kept private to your business.",
      ] },
      { heading: "Logging costs", text: ["On the Money tab, add materials, wages, fuel, accommodation and other costs with a quantity and unit (for example 52 m³ of concrete). Hired plant is costed automatically from the hire dates, so you don't add it twice."] },
      { heading: "Finishing a job", steps: [
        "Click Mark completed when the work is done. People and vehicles come off the job automatically.",
        "Record payments as they come in, or click Mark customer paid when it's settled.",
        "A completed job is locked so its figures can't be changed by accident. Only the owner can reopen it.",
      ] },
    ],
  },
  {
    slug: "calendar",
    group: "Jobs and people",
    title: "Calendar",
    summary: "See who's where, by month, week or person.",
    sections: [
      { heading: "Three views", points: [
        "Month: every job as a bar across the days it runs.",
        "Week: a closer look at the next seven days.",
        "Team: one row per person, so you can see who's free.",
      ] },
      { heading: "Holidays", text: ["Approved leave shows on the calendar, so you can see who's off before you plan a job."] },
      { heading: "What staff see", text: ["Employees only see the jobs they're on. Managers, admins and owners see everything."] },
    ],
  },
  {
    slug: "customers",
    group: "Jobs and people",
    title: "Customers",
    summary: "Keep contact details, jobs and invoices for each customer together.",
    sections: [
      { heading: "A customer's page", text: ["Each customer's page shows their contact details, all their jobs and their quotes and invoices, so you can see what they owe and what work you've done for them."] },
      { heading: "Quotes and invoices", text: ["When you pick a customer on a quote or invoice, only that customer's jobs show in the job list."] },
    ],
  },
  {
    slug: "employees",
    group: "Jobs and people",
    title: "Employees, subcontractors and tickets",
    summary: "Pay rates, CIS details and CSCS, CPCS and first aid tickets for everyone who works for you.",
    sections: [
      { heading: "Adding someone", text: ["Add employees and subcontractors with their phone, job title, pay type (hourly or daily) and rate. For subcontractors, add their CIS status and UTR so deductions are worked out for you."] },
      { heading: "Tickets and qualifications", steps: [
        "Open the person and add each card or course: CSCS, CPCS, NPORS, SMSTS, first aid and so on.",
        "Add the expiry date.",
        "You'll get a reminder before it runs out, and the dashboard flags anything that has expired.",
      ] },
      { heading: "Leave", text: ["Staff with a login apply for holiday or time off from their phone. You approve or decline it under Leave, and approved leave shows on the calendar."] },
      { heading: "Expenses", text: ["Staff log what they've spent, with the supplier and job. Anything paid with their own money shows under Who needs paying back, with a Mark paid back button."] },
    ],
  },
  {
    slug: "machinery-hire",
    group: "Plant, vans and kit",
    title: "Plant hire",
    summary: "Know what's on hire, which job it's costing, and when it's due back.",
    sections: [
      { heading: "Logging a hire", text: ["Add the machine, supplier, their reference, the job it's for, the start date, when it's due back and the rate per day or week."] },
      { heading: "What it costs the job", text: ["Hire is costed from the days it's been on the job, so the job's profit is always up to date and nothing is counted twice."] },
      { heading: "Returning plant", steps: [
        "Open Hire returns to see everything still out.",
        "Tick the machines that have gone back and enter the return date.",
        "The hire stops costing the job from that date.",
      ] },
      { heading: "Reminders", text: ["You get a reminder before each machine is due back, so you're not paying for something sitting idle on site."] },
    ],
  },
  {
    slug: "owned-plant",
    group: "Plant, vans and kit",
    title: "Owned plant and certificates",
    summary: "Machines you own, their thorough examination and service dates, and their inspection certificates.",
    sections: [
      { heading: "Adding a machine", text: ["Under Owned plant, add each machine with its type, make and model, serial and fleet number, and when its next thorough examination (LOLER) or inspection and service are due. You'll get reminders before each date."] },
      { heading: "Inspection certificates", steps: [
        "Upload an inspection certificate (such as a LOLER thorough examination report) when you add the machine, or later with the Upload inspection certificate button on the machine or the Owned plant list: a PDF, or a photo of the paper copy.",
        "Add the expiry date if it has one, and you'll be reminded before it runs out.",
        "Click a certificate to open it full size.",
        "From there, Download it or Email it to a site manager or main contractor from your own mail app.",
      ] },
      { heading: "Emailing a certificate", text: ["Click Email on a certificate. On a phone, your share menu opens with the certificate attached: pick Mail, Outlook or Gmail. On a computer, your mail app opens with a new email that has a download link to the certificate; the link works for 7 days."] },
    ],
  },
  {
    slug: "vehicles",
    group: "Plant, vans and kit",
    title: "Vehicles",
    summary: "MOT, insurance, tax and service dates for every van and pickup, with reminders.",
    sections: [
      { heading: "Adding a vehicle", text: ["Add the registration, make and model, and the dates the MOT, insurance, road tax and next service are due."] },
      { heading: "Reminders", text: ["Each date gets its own reminder: by default 30, 14, 7, 3 and 1 days before, and on the day. You can change the timing under Reminders."] },
      { heading: "Vans on jobs", text: ["On a job's Team and vehicles tab, add the vans on site and the dates they're there. When the job is completed, they come off it automatically."] },
      { heading: "Keeping records tidy", text: ["When you sell a vehicle, archive it. It stops sending reminders but its history is kept."] },
    ],
  },
  {
    slug: "kit-inspections",
    group: "Plant, vans and kit",
    title: "Kit inspections",
    summary: "Harnesses, lanyards, slings, ladders and towers: who has what, and when it's next checked.",
    sections: [
      { heading: "Adding kit", text: ["Add each item with its type, serial number, who it's issued to, how often it must be inspected (every 1, 3, 6 or 12 months) and a retire-by date if it has one."] },
      { heading: "Recording an inspection", steps: [
        "Open the item and add an inspection: date, who checked it and pass or fail.",
        "The next inspection date moves on automatically.",
        "Every inspection is kept as a history, which is useful if HSE or a main contractor asks.",
      ] },
      { heading: "Failed or retired kit", text: ["Mark kit as quarantined if it fails, or retired when it's thrown away. Retired kit stops sending reminders."] },
    ],
  },
  {
    slug: "renewals",
    group: "Plant, vans and kit",
    title: "Renewals",
    summary: "Insurance, licences and contracts that need renewing, with reminders.",
    sections: [
      { heading: "What to add", points: ["Business insurance, like public liability and employer's liability.", "Licences and certificates, like your waste carrier licence.", "Contracts, and equipment inspections not covered by Kit."] },
      { heading: "Reminders", text: ["Each renewal sends reminders before its due date, on the same schedule as everything else."] },
    ],
  },
  {
    slug: "finances",
    group: "Money",
    title: "Finances",
    summary: "Every pound in and out, tied to a job, so you know what each job really made.",
    sections: [
      { heading: "Money in and money out", text: ["Log payments received and costs paid, with a category, date, supplier and the job it belongs to. Mark anything you still owe as unpaid with a due date, and you'll be reminded."] },
      { heading: "Finances, expenses and received invoices", points: [
        "Finances is the full record of money in and out.",
        "Expenses are what staff spend on the job. They go into Finances by themselves.",
        "Received invoices are bills from suppliers. When you mark one paid, it goes into Finances by itself.",
      ] },
      { heading: "Not accounting software", text: ["The figures help you run jobs and see profit. They don't replace your accountant or bookkeeping software."] },
    ],
  },
  {
    slug: "cis",
    group: "Money",
    title: "CIS",
    summary: "Construction Industry Scheme deductions worked out for you, grouped by tax month.",
    sections: [
      { heading: "Set up your subcontractors", text: ["On each subcontractor's employee page, set their CIS status (gross 0%, registered 20%, or not registered 30%) and their 10-digit UTR."] },
      { heading: "Paying a subcontractor", steps: [
        "On the CIS page, record the payment: the amount before VAT and how much of it was materials.",
        "The deduction is worked out on the labour part only, and rounded down to the penny.",
        "You see what to pay them and what to pay HMRC.",
      ] },
      { heading: "Monthly returns", text: ["Payments are grouped into CIS tax months (6th to 5th). Each month shows the total deducted and the return due date (the 19th). Download the month as a spreadsheet to fill in your return or send to your accountant."] },
      { heading: "Try the maths", text: ["Use the free CIS calculator on our website to check any payment."] },
    ],
  },
  {
    slug: "quotes-and-invoices",
    group: "Money",
    title: "Quotes and invoices",
    plan: "Professional and Business plans",
    summary: "Professional PDF quotes and invoices, with VAT, reverse charge and payments tracked.",
    sections: [
      { heading: "Making a quote or invoice", steps: [
        "Click New quote or New invoice and choose the customer. Only that customer's jobs show in the job list.",
        "Add lines with a description, quantity, price and VAT rate.",
        "Tick reverse charge if the domestic reverse charge for construction applies.",
        "Save it as a draft, then mark it sent when it goes to the customer.",
      ] },
      { heading: "Numbers and PDFs", text: ["Quotes are numbered QUO-0001 and invoices INV-0001 automatically. Download a PDF with your business details and bank details to send."] },
      { heading: "Locked once sent", text: ["Once a quote or invoice is sent, its lines can't be changed, so what you send is what's on record. Make a new one if something needs to change."] },
      { heading: "Getting paid", text: ["Record payments against an invoice as they come in. When the full amount is paid, it's marked paid by itself. Overdue invoices show on your dashboard and in your reminders."] },
      { heading: "Quote to invoice", text: ["When a quote is accepted, click Create invoice to turn it into a draft invoice with the same customer, job and lines."] },
    ],
  },
  {
    slug: "received-invoices",
    group: "Money",
    title: "Received invoices",
    summary: "Bills from suppliers and hire firms, with due dates and reminders.",
    sections: [
      { heading: "Logging a bill", text: ["Add the supplier, their invoice number, date, due date, amount and VAT, the category and the job it's for."] },
      { heading: "Paying it", text: ["Mark it paid with the date. It goes into Finances automatically and counts against the job."] },
      { heading: "Reminders", text: ["Unpaid bills send reminders before they're due, so you keep suppliers happy."] },
    ],
  },
  {
    slug: "reports",
    group: "Money",
    title: "Reports",
    plan: "Professional and Business plans",
    summary: "Money in and out, spending by category and profit on every job, with Excel downloads.",
    sections: [
      { heading: "What's in Reports", points: [
        "Money in and out: payments actually received and made, month by month, as a chart.",
        "Spending by category: where the money goes, like materials, wages, fuel and hire.",
        "Profit by job: for each job, its value, labour, hire and other costs, and the profit.",
      ] },
      { heading: "Choose the period", text: ["Pick this month, this quarter, this year or your own dates."] },
      { heading: "Download to Excel", text: ["Every report downloads as a tidy Excel file with headings, £ formats and totals, ready for your accountant."] },
    ],
  },
  {
    slug: "reminders",
    group: "Your account",
    title: "Reminders",
    summary: "One place for everything coming up or overdue.",
    sections: [
      { heading: "What you're reminded about", points: [
        "Hired plant due back, and jobs due to finish.",
        "Tickets and qualifications expiring.",
        "Vehicle MOT, insurance, tax and service.",
        "Renewals, kit inspections and retire-by dates.",
        "Unpaid invoices from customers, bills from suppliers and other money owed.",
      ] },
      { heading: "When", text: ["By default, 30, 14, 7, 3 and 1 days before, and on the day. Owners and admins can change the timing under Reminders. The bell at the top shows how many are waiting."] },
    ],
  },
  {
    slug: "importing",
    group: "Your account",
    title: "Importing your data",
    summary: "Bring customers, staff, jobs and more across from a spreadsheet.",
    sections: [
      { heading: "How to import", steps: [
        "Go to Import and choose what you're importing.",
        "Download the Excel template and fill it in, or use your own spreadsheet with the same column names.",
        "Upload the .xlsx file. You'll see a preview with any problems before anything is saved.",
        "Click Import.",
      ] },
      { heading: "Older files", text: ["Old .xls files need saving as .xlsx first. In Excel or LibreOffice, use Save As and choose Excel Workbook (.xlsx)."] },
    ],
  },
  {
    slug: "security",
    group: "Your account",
    title: "Account and security",
    summary: "Passwords, two-step verification and what to do if you think someone got in.",
    sections: [
      { heading: "Passwords", text: ["Passwords need at least 10 characters with letters and numbers. Three random words work well, like ladder-pebble-orange7. Don't use the same password anywhere else."] },
      { heading: "Two-step verification (2FA)", steps: [
        "Go to Account and security and switch on two-step verification.",
        "Scan the code with an authenticator app such as Google Authenticator or Microsoft Authenticator.",
        "Save your 5 backup codes somewhere safe. Each one works once if you lose your phone.",
        "Tick Remember this device at login to skip the code on that device for 14 days.",
      ] },
      { heading: "If you think someone got into your account", steps: [
        "Go to Account and security and click Log me out on all devices.",
        "Owners and admins can also click Log out the whole team.",
        "Log in again and change your password.",
        "Contact us at support@worksbridge.co.uk.",
      ] },
    ],
  },
  {
    slug: "plans-and-billing",
    group: "Your account",
    title: "Plans and billing",
    summary: "Free trial, plans, paying and cancelling.",
    sections: [
      { heading: "Free trial", text: ["Every business gets 14 days free with everything included, and no card needed. Near the end we'll remind you to choose a plan. If you don't, your data is kept, but you'll need a plan to carry on using it."] },
      { heading: "Plans", points: [
        "Starter: up to 5 staff, with jobs, customers, plant, vehicles, finances, reminders and priority support.",
        "Professional: up to 20 staff, plus quotes and invoices, reports and Excel exports.",
        "Business: up to 100 staff and everything in Professional. Larger teams get a quote.",
      ] },
      { heading: "Paying and changing plan", text: ["Pay monthly, or yearly and get 2 months free, by card, Apple Pay, Google Pay or UK Direct Debit. To change plan, update your card or cancel, the owner goes to Plan and billing and clicks Manage billing. Cancelling stops your plan renewing."] },
    ],
  },
  {
    slug: "your-data",
    group: "Your account",
    title: "Your data and privacy",
    summary: "Where your data is kept, how it's protected, and how to download or delete it.",
    sections: [
      { heading: "Kept separate and safe", points: [
        "Each business's data is walled off from every other business in the database itself, not just hidden on screen.",
        "Everything is stored in the EU (Frankfurt) and sent over encrypted connections.",
        "Every change is logged, and the whole database is backed up and encrypted every week.",
      ] },
      { heading: "Download everything", text: ["The owner or an admin can go to Account and security and click Download all data. It's an Excel file with a sheet for each type of record."] },
      { heading: "Delete your business", text: ["The owner can permanently delete the business and all its data from Account and security. It can't be undone. Deleted data stays in old backups for up to 90 days, then it's gone."] },
      { heading: "More detail", text: ["Read our privacy notice for the full details. Worksbridge is registered with the Information Commissioner's Office."] },
    ],
  },
];

export const guide = (slug: string) => GUIDES.find((g) => g.slug === slug);
