import '@/index.css';
import CollaboratorProfile from '../components/CollaboratorProfile';
import { useParams } from 'react-router';
import { NewCollaboratorForm } from '../components/NewCollaboratorForm';



export default function CollaboratorPage() {
  const id = useParams().id;


  return (
    <div className="flex h-screen">

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {
          id === "new" ? <NewCollaboratorForm /> : <CollaboratorProfile id={id ?? ''} />
        }
      </main>

    </div>
  );
}
