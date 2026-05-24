import { useState } from "react"
import { Outlet } from "react-router-dom"
import Sidebar from "./Sidebar"
import TopBar from "./TopBar"
import { GroupProvider } from "@/contexts/GroupContext"
import { MobileSidebar } from "./MobileSidebar"

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <GroupProvider>
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <Sidebar />
        <MobileSidebar open={mobileOpen} onOpenChange={setMobileOpen} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar onMenu={() => setMobileOpen(true)} />
          <main className="flex-1 overflow-y-auto p-4 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </GroupProvider>
  )
}
