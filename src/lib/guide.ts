/**
 * The quick guide shown the first time the app opens, and any time from
 * Settings. Each page shows the real buttons with the same icons and names
 * the app uses, and what each one does.
 */
export type GuideButton = {
  /** Ionicons name, the same one the app uses for this button. */
  icon: string;
  label: string;
  does: string;
};

export type GuidePage = {
  key: string;
  /** Ionicons name for the page header. */
  icon: string;
  color: string;
  title: string;
  lead: string;
  buttons: GuideButton[];
};

export const GUIDE: GuidePage[] = [
  {
    key: 'tabs',
    icon: 'apps-outline',
    color: '#1F8A63',
    title: 'The tabs at the bottom',
    lead: 'Six tabs take you everywhere. You can always get back with one tap.',
    buttons: [
      { icon: 'home-outline', label: 'Home', does: 'What is due, your home health score and shortcuts.' },
      { icon: 'layers-outline', label: 'My stuff', does: 'Each home and vehicle with its tasks and records.' },
      { icon: 'umbrella-outline', label: 'Insurance', does: 'Policies, claims, documents and your home inventory.' },
      { icon: 'people-outline', label: 'Pros', does: 'Plumbers, mechanics and other pros you trust.' },
      { icon: 'shield-checkmark-outline', label: 'Warranties', does: 'Receipts and when each warranty runs out.' },
      { icon: 'settings-outline', label: 'Settings', does: 'Reminders, calendar, backup and this guide.' },
    ],
  },
  {
    key: 'home',
    icon: 'home-outline',
    color: '#2D7FD3',
    title: 'The Home screen',
    lead: 'Open the app and this is what you see first.',
    buttons: [
      { icon: 'search', label: 'Search bar', does: 'Ask things like "what size is my furnace filter" and get the answer.' },
      { icon: 'heart-outline', label: 'Home health', does: 'Goes up as you keep up. Overdue work brings it down.' },
      { icon: 'grid-outline', label: 'Tiles', does: 'Shortcuts to the seasonal list, chores, documents, inventory and more.' },
      { icon: 'list-outline', label: 'Due list', does: 'Everything coming up, most urgent first. Tap one to open it.' },
    ],
  },
  {
    key: 'tasks',
    icon: 'checkmark-circle-outline',
    color: '#E07B1F',
    title: 'Getting things done',
    lead: 'Every home and vehicle gets a starter schedule. Change it however you like.',
    buttons: [
      { icon: 'checkmark', label: 'Mark done', does: 'Save the date, cost, photos and who did it. The next due date resets.' },
      { icon: 'calendar-outline', label: 'Add to calendar', does: 'Put the next due date on your phone calendar.' },
      { icon: 'create-outline', label: 'Edit task', does: 'Change how often it repeats or its name.' },
      { icon: 'add', label: 'Add a task', does: 'On a home or vehicle page, add anything the starter list missed.' },
    ],
  },
  {
    key: 'stuff',
    icon: 'layers-outline',
    color: '#7B56D6',
    title: 'A home or vehicle page',
    lead: 'Open one from My stuff to see everything about it.',
    buttons: [
      { icon: 'add', label: 'Add an appliance', does: 'Your water heater, cooler or range with model numbers and photos.' },
      { icon: 'add', label: 'Add something', does: 'Under Things I buy. Paint colors, bulbs, filters and where you got them.' },
      { icon: 'hammer-outline', label: 'Start a project', does: 'The DIY Tracker. Track what a project costs, room by room, with receipts.' },
      { icon: 'document-text-outline', label: 'PDF report', does: 'A full record to print or send when you sell.' },
      { icon: 'key-outline', label: 'Hand off to the next owner', does: 'Selling? Send your records and pros to the buyer.' },
    ],
  },
  {
    key: 'insurance',
    icon: 'umbrella-outline',
    color: '#1B4E96',
    title: 'Insurance',
    lead: 'Everything you need when something goes wrong, in one tab.',
    buttons: [
      { icon: 'add', label: 'Add a policy', does: 'Company, policy number, agent and the claims phone number.' },
      { icon: 'call-outline', label: 'Claims line', does: 'Call your insurance company in one tap.' },
      { icon: 'folder-outline', label: 'Documents', does: 'Deeds, closing papers, permits and other papers as photos or PDFs.' },
      { icon: 'cube-outline', label: 'Home inventory', does: 'What you own, room by room, with photos and serial numbers.' },
      { icon: 'document-text-outline', label: 'Insurance PDF', does: 'One summary with what agents ask about your home.' },
    ],
  },
  {
    key: 'safe',
    icon: 'cloud-upload-outline',
    color: '#B3261E',
    title: 'Keep it safe',
    lead: 'Everything stays on this phone. Nothing is uploaded, so back it up.',
    buttons: [
      { icon: 'cloud-upload-outline', label: 'Back up now', does: 'In Settings. Save the file to iCloud Drive, Google Drive or email.' },
      { icon: 'cloud-download-outline', label: 'Restore', does: 'Bring it all back on a new or replaced phone.' },
      { icon: 'notifications-outline', label: 'Reminders', does: 'A heads-up before things are due. Pick how early.' },
      { icon: 'help-circle-outline', label: 'How to use the app', does: 'In Settings, opens this guide again anytime.' },
    ],
  },
];
