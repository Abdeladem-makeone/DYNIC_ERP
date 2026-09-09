interface Props { title: string; icon?: string; description?: string; }

export default function PlaceholderPage({ title, icon = "🚧", description }: Props) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-center gap-4">
      <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center text-3xl select-none">
        {icon}
      </div>
      <div>
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        <p className="text-muted-foreground text-sm mt-1">{description ?? "Module en cours de développement"}</p>
      </div>
    </div>
  );
}
