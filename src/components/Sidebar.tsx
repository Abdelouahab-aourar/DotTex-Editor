import { Folder, FolderOpen, Search } from 'lucide-react'
type Props = {
    selected: number | null
    setSelected: (state: number | null) => void
    collapsePanel: () => void
    expandPanel: () => void
    expandMethod: any
}
export const Sidebar = ({ selected, setSelected, collapsePanel, expandPanel, expandMethod }: Props) => {
    const handleIconClick = (index: number) => {
        expandMethod.current = "click"
        if (selected === index) {
            setSelected(null);
            collapsePanel();
        } else {
            setSelected(index);
            expandPanel();
        }
    };
    const navItems = [
        { id: 0, label: "Explorer", activeIcon: FolderOpen, inactiveIcon: Folder },
        { id: 1, label: "Search", activeIcon: Search, inactiveIcon: Search },
    ];
    return (
        <aside className="w-15 h-full bg-background border-r border-border flex flex-col space-y-3 items-center">
            {
                navItems.map((item) => {
                    const isSelected = selected === item.id;
                    const IconTag = (isSelected) ? item.activeIcon : item.inactiveIcon;

                    return (
                        <button
                            key={item.id}
                            type="button"
                            title={item.label}
                            aria-label={item.label}
                            aria-pressed={isSelected}
                            onClick={() => handleIconClick(item.id)}
                            className={`px-2 py-3 hover:cursor-pointer ${isSelected ? "border-l-2 border-l-blue-500" : "border-l-2 border-l-transparent"} border-r-2 border-r-transparent flex items-center justify-center`}
                        >
                            <IconTag
                                size={28}
                                strokeWidth={2}
                                className={`transition-all ${isSelected ? "text-text" : "text-stroke hover:text-text"}`}
                            />
                        </button>
                    );
                })
            }
        </aside>
    );
};
