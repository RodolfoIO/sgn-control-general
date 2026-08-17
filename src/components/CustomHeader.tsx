interface CustomHeaderProps {
    title: string;
    description: string;
}

const CustomHeader = ({ title, description }: CustomHeaderProps) => {
  return (
    <header className="flex items-start justify-between mb-6">
      <div className="flex gap-4">
        <div className="w-1.5 bg-[#1e3a5f] self-stretch rounded-full" />

        <div>
          <h1 className="text-[#1e3a5f] text-xl md:text-2xl font-semibold mb-2">
            {title}
          </h1>

          <p className="text-[#1e3a5f] text-base md:text-lg font-medium max-w-2xl">
            {description}
          </p>
        </div>
      </div>

      <div className="hidden md:flex items-center gap-3">
        <img src="/LOGO-CDAG.png" alt="CDAG Logo" className="h-25" />
      </div>
    </header>
  );
};

export default CustomHeader;
