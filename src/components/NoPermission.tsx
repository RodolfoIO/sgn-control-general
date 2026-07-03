const NoPermission = () => {
  return (
    <div className="flex flex-col items-center justify-center h-full">
      <h1 className="text-2xl font-bold mb-4">Acceso denegado</h1>
      <p className="text-gray-600">No tienes permisos para ver esta página.</p>
    </div>
  );
};

export default NoPermission;
