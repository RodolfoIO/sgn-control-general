import { Outlet } from "react-router"

const PersonalPage = () => {
  return (
    <div className="min-h-full p-4">
        <Outlet />
    </div>
  )
}

export default PersonalPage