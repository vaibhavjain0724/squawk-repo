function Header({title}){
    return (
        <header>
            <h2>{title}</h2>

            <nav>
                <a href="/">Dashboard</a>
                <a href="/projects">Projects</a>
                <a href="/settings">Settings</a>
            </nav>
        </header>
    );
}

export default Header;