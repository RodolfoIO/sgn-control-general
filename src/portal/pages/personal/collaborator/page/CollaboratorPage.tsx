import '@/index.css';
import { useState } from 'react';
import { collaborators as initialData } from './mockData';
import type { Collaborator } from './types';
import CollaboratorProfile from '../components/CollaboratorProfile';
import { useParams } from 'react-router';

export default function CollaboratorPage() {
  const id = useParams().id;
  const [data, setData] = useState<Collaborator[]>(initialData);
  const [selectedId] = useState<string>(initialData[0].id);

  const selected = data.find((c) => c.id === selectedId) ?? data[0];

  const handleChange = (updated: Collaborator) => {
    setData((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };
  console.log(id)

  return (
    <div className="flex h-screen">

      {/* Main content */}
      <main className="flex-1 min-w-0">
        <CollaboratorProfile collaborator={selected} onChange={handleChange} />
      </main>

    </div>
  );
}
