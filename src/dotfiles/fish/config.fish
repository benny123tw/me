# Parts of this are based on https://github.com/craftzdog/dotfiles-public

set fish_greeting ""

set -gx TERM xterm-256color

# aliases
alias ls "ls -p -G"
alias la "ls -A"
alias ll "ls -l"
alias lla "ll -A"
alias g git
alias t tmux
alias y yazi
alias pn pnpm
alias python python3
command -qv nvim && alias vim nvim

set -gx EDITOR nvim

# node-gyp / node-pre-gyp: Homebrew Python is broken on this machine
# (pyexpat can't find _XML_SetAllocTrackerActivationThreshold in /usr/lib/libexpat.1.dylib).
# Xcode's bundled Python works.
set -gx npm_config_python /Applications/Xcode.app/Contents/Developer/usr/bin/python3

set -gx PATH bin $PATH
set -gx PATH ~/bin $PATH
set -gx PATH ~/.local/bin $PATH

# Custom CLI tools
# ECD - for quickly opening VSCode after downloading exercises from Exercism
set -gx PATH $HOME/Documents/Projects/rust/exercism-cli-enhancement/target/debug $PATH

# NodeJS
set -gx PATH node_modules/.bin $PATH

# Go
set -g GOPATH $HOME/go
set -gx PATH $GOPATH/bin $PATH

# NVM
nvm use stable
function __check_rvm --on-variable PWD --description 'Do nvm stuff'
    status --is-command-substitution; and return

    if test -f .nvmrc; and test -r .nvmrc

        nvm use
    else
    end
end

switch (uname)
    case Darwin
        source (dirname (status --current-filename))/config-osx.fish
    case Linux
        source (dirname (status --current-filename))/config-linux.fish
    case '*'
        source (dirname (status --current-filename))/config-windows.fish
end

set LOCAL_CONFIG (dirname (status --current-filename))/config-local.fish
if test -f $LOCAL_CONFIG
    source $LOCAL_CONFIG
end

# Auto-load all .fish files from custom conf.d folder
set CUSTOM_CONF_DIR (dirname (status --current-filename))/conf.d
if test -d $CUSTOM_CONF_DIR
    for f in $CUSTOM_CONF_DIR/*.fish
        source $f
    end
end

# init Oh-My-Posh
# oh-my-posh prompt init fish --config https://raw.githubusercontent.com/JanDeDobbeleer/oh-my-posh/v(oh-my-posh --version)/themes/tonybaloney.omp.json | source

# pnpm
set -gx PNPM_HOME "$HOME/Library/pnpm"
if not string match -q -- $PNPM_HOME $PATH
    set -gx PATH "$PNPM_HOME" $PATH
end
# pnpm end
# bun
set --export BUN_INSTALL "$HOME/.bun"
set --export PATH $BUN_INSTALL/bin $PATH

# Java
alias javafmt google-java-format
alias java-21 "set -gx JAVA_HOME (/usr/libexec/java_home -v 21); java -version"
alias java-17 "set -gx JAVA_HOME (/usr/libexec/java_home -v 17); java -version"

# Rust
set -gx PATH "$HOME/.cargo/bin" $PATH

# Idea
function idea
    open -na "IntelliJ IDEA.app" --args $argv
end

# Added by OrbStack: command-line tools and integration
# This won't be added again if you remove it.
source ~/.orbstack/shell/init2.fish 2>/dev/null || :

# Added by Spectra
if not contains $HOME/.local/bin $PATH
    set -gx PATH $HOME/.local/bin $PATH
end

# >>> grok installer >>>
fish_add_path $HOME/.grok/bin
# <<< grok installer <<<

# Added by Antigravity CLI installer
set -gx PATH "$HOME/.local/bin" $PATH

# kanban
fish_add_path ~/.kanban/bin
