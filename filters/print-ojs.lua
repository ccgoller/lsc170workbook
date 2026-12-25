-- Convert OJS interactive calls and <details>/<summary> hints into clean
-- printable blocks for non-HTML outputs (PDF/Typst, LaTeX, EPUB).
-- HTML output is left completely untouched.

if quarto.doc.is_format("html") then
  return {}
end

local function trim(s)
  return (s:gsub("^%s+", ""):gsub("%s+$", ""))
end

local function decode_args(arg_str)
  local ok, parsed = pcall(quarto.json.decode, "[" .. arg_str .. "]")
  if ok and type(parsed) == "table" then
    return parsed
  end
  return nil
end

local function strip_comments(text)
  local lines = {}
  for line in (text .. "\n"):gmatch("([^\r\n]*)\r?\n") do
    if not line:match("^%s*//") then
      table.insert(lines, line)
    end
  end
  return trim(table.concat(lines, "\n"))
end

function CodeBlock(el)
  if not (el.classes:includes("ojs") or el.classes:includes("{ojs}")) then
    return nil
  end

  local body = strip_comments(el.text)
  if body == "" or body:match("^import%s+") then
    return {}
  end

  local fn, arg_str = body:match("^([%w_]+)%s*%((.*)%)$")
  if not fn then
    return nil
  end

  local args = decode_args(arg_str)
  if not args then
    return nil
  end

  if fn == "checklist" and type(args[2]) == "table" then
    local items = {}
    for _, item in ipairs(args[2]) do
      table.insert(items, { pandoc.Plain({ pandoc.Str("☐ " .. tostring(item)) }) })
    end
    return pandoc.BulletList(items)
  end

  if fn == "notes" and args[2] ~= nil then
    local prompt = tostring(args[2])
    local line = pandoc.Str(string.rep("_", 78))
    return {
      pandoc.Para({ pandoc.Strong({ pandoc.Str("Reflection / Notes:") }), pandoc.Space(), pandoc.Str(prompt) }),
      pandoc.Para({ pandoc.Emph({ pandoc.Str("Write your notes below (or use the interactive web workbook to save automatically):") }) }),
      pandoc.Para({ line }),
      pandoc.Para({ line }),
      pandoc.Para({ line }),
    }
  end

  if fn == "quiz" and args[2] ~= nil and type(args[3]) == "table" then
    local question = tostring(args[2])
    local items = {}
    for _, opt in ipairs(args[3]) do
      table.insert(items, { pandoc.Plain({ pandoc.Str(tostring(opt)) }) })
    end
    return {
      pandoc.Para({ pandoc.Strong({ pandoc.Str("Knowledge check:") }), pandoc.Space(), pandoc.Str(question) }),
      pandoc.OrderedList(items, pandoc.ListAttributes(1, pandoc.UpperAlpha, pandoc.Period)),
    }
  end

  return nil
end

function RawBlock(el)
  if not el.format:match("html") then
    return nil
  end
  local txt = el.text
  if txt:match("^%s*</?details[^>]*>%s*$") then
    return {}
  end
  local summary = txt:match("<summary[^>]*>(.-)</summary>")
  if summary then
    summary = summary:gsub("&amp;", "&"):gsub("<[^>]+>", "")
    summary = trim(summary)
    return pandoc.Para({ pandoc.Strong({ pandoc.Str(summary) }) })
  end
  return nil
end

function RawInline(el)
  if not el.format:match("html") then
    return nil
  end
  local txt = el.text
  if txt:match("^%s*</details>%s*$") or txt:match("^%s*</summary>%s*$") then
    return {}
  end
  local summary = txt:match("<details[^>]*>%s*<summary[^>]*>(.-)</summary>")
  if summary then
    summary = summary:gsub("&amp;", "&"):gsub("<[^>]+>", "")
    summary = trim(summary)
    return pandoc.Strong({ pandoc.Str(summary) })
  end
  if txt:match("^%s*<details[^>]*>%s*$") or txt:match("^%s*<summary[^>]*>%s*$") then
    return {}
  end
  return nil
end
