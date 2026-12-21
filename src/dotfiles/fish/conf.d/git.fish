# Git abbreviations
abbr -a gs 'git switch'
abbr -a gp 'git push'
abbr -a gc 'codegpt commit --no_confirm'

# Copy last commit SHA to clipboard
function lshap
  git rev-parse HEAD | tr -d '\n' | pbcopy
  echo "Copied: "(git rev-parse --short HEAD)
end

# Commit and push
function gcp
  codegpt commit --no_confirm && git push
end
