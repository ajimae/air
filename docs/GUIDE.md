# The Mini guide

Everything about Mini in one place: how to install it, how each part of it works, every setting and shortcut, and how to build it and find your way around the code. For the short version, see the [README](../README.md).

![Mini with its tabs across the top](../screenshots/minii.png)

- [Installing](#installing)
- [The window](#the-window)
- [The address field](#the-address-field)
- [Custom bangs](#custom-bangs)
- [mini:// addresses](#mini-addresses)
- [Tabs](#tabs)
- [Split View](#split-view)
- [Tasks](#tasks)
- [Bookmarks](#bookmarks)
- [History](#history)
- [Downloads](#downloads)
- [Extensions](#extensions)
- [User scripts](#user-scripts)
- [Passwords](#passwords)
- [Privacy and blocking](#privacy-and-blocking)
- [Content blocking](#content-blocking)
- [Reading and translating](#reading-and-translating)
- [Settings](#settings)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Command line](#command-line)
- [Updates](#updates)
- [Building from source](#building-from-source)
- [How the code is laid out](#how-the-code-is-laid-out)

## Installing

Download Mini from the [Releases page](https://github.com/minie-labs/mini/releases). Each release has:

| File | For |
| --- | --- |
| `mini-v…-mac-arm64.dmg` / `.zip` | Macs with Apple Silicon (M1 and later) |
| `mini-v…-mac-x86.dmg` / `.zip` | Macs with an Intel processor |
| `mini-installer…` (`.exe`) and a `.zip` | Windows |
| `mini-…-amd64.deb` | Debian and Ubuntu |
| `mini-…-x86_64.rpm` | Fedora and Red Hat |

**On a Mac**, open the disk image and drag Mini onto Applications. Mini isn't notarized by Apple yet, so the first time you open it macOS says it can't check it: right-click Mini in Applications and choose **Open**, then **Open** again. You only do this once. If macOS instead says Mini is damaged, run this in Terminal and open it again:

```bash
xattr -dr com.apple.quarantine /Applications/Mini.app
```

Updates after that install themselves (see [Updates](#updates)), and macOS won't ask again.

**Coming from Air**, Mini's earlier name: the first time Mini opens it brings over everything Air had (settings, history, bookmarks, open tabs, extensions and saved passwords), along with the keychain key those are locked with, so you stay signed in to your sites. macOS may ask once to let Mini read that key. Air's own copy is left as it was.

## The window

Mini is the page and your tabs, and little else. The tabs sit in one of four places, chosen in **Settings › Appearance › Tabs**:

- **Left**: a column down the left side, with back, forward and reload at its top and its buttons (bookmarks, extensions, downloads, settings, your tasks) at its foot.
- **Right**: the same column on the right.
- **Icons only**: a narrow column of site icons; a tab's title shows when you point at it.
- **Top**: a row across the top of the window, with the buttons at its right end.

**Folding the tabs away.** Press **⌘S** (or choose **View › Toggle Tabs**) and the tabs fold out of sight: the page takes the whole window. Push the pointer to the edge where they were and they slide back out over the page; move away and they go again. They stay out while you're using them: typing an address, a menu or popover opened from them, renaming a task. **Settings › Appearance › Hide the tabs** keeps them folded from launch.

**The page as a card** (**Settings › Appearance**) leaves a little room around the page and rounds its corners. **Glass tab** puts the tab you're on under a pane of glass that slides to the next one as you switch.

**Hiding buttons.** **Settings › Appearance › Advanced › Buttons in the bar** has a checkbox for each of back, forward, reload, bookmarks, extensions, tasks and settings. A hidden button's shortcut still works, and a popover opened from the keyboard appears where its button would be.

## The address field

Press **⌘L** (or **⌘K**, or click the tab you're on) and type. The field searches your open tabs, bookmarks and history as you type, and offers search suggestions from your search engine. Return opens the first suggestion, an address, or a search; **⌘Return** opens it in a new tab behind the one you're on.

- Type `!` for commands: `!bookmarks` and `!history` search them, `!task` and `!newtask` go to or make a task, `!settings` opens Settings, `!screenshot` saves the page as an image, `!clearhistory`, `!importbookmarks`, `!exportbookmarks` and more. `!run` runs one of your [user scripts](#user-scripts). You can add your own, too: see [Custom bangs](#custom-bangs).
- `mini://settings`, `mini://bookmarks`, `mini://history`, `mini://downloads` and `mini://whatsnew` open Mini's own pages, one tab each. Every `mini://` address is listed under [mini:// addresses](#mini-addresses).
- **⌘T** opens the field for a new tab; the tab is made only once you choose somewhere to go, at the end of your tabs.

## Custom bangs

A custom bang is your own `!` command: a short phrase that opens an address, with the words you type after it filled in. Make one in **Settings › Browsing › Custom bangs › Add custom bang**:

- **Phrase**: what you type, such as `!wiki`. The `!` is added if you leave it out; it's one word, in lower case.
- **Description** (optional): shown beside the phrase in the address field's suggestions, to remind you what it does.
- **Redirect URL**: the address it opens. Put `%s` where the words you type after the phrase should go.

With the Redirect URL `https://en.wikipedia.org/w/index.php?search=%s`, typing `!wiki moon landing` opens Wikipedia's search for "moon landing" (the words are encoded for the address). A bang whose address has no `%s` opens it as soon as you choose it.

Bangs work whichever search engine you use. Like Mini's own commands, a bang opens in a new tab unless the tab you're on is empty. **Edit** and **Remove** beside each one change or delete it. A phrase that one of Mini's own commands already uses (`!settings`, `!history` and so on) stays Mini's.

## mini:// addresses

Mini's own pages have `mini://` addresses. Type the short form, `mini://name`, and Mini opens `mini://app/pages/name/index.html`, keeping anything after `?` or `#`. Old `min://` addresses still work and become `mini://`.

**Pages to open yourself.** Each is kept to one tab: asking for it again, however you ask (its address, its shortcut, a link, reopening a closed tab), goes to the open tab. Duplicate Tab is greyed out on them.

| Address | Opens |
|---|---|
| `mini://settings` | Settings, at the section you last had open |
| `mini://settings#section` | Settings at that section: `general`, `appearance`, `tabs`, `browsing`, `passwords`, `privacy`, `extensions`, `keyboard` (Keyboard & Mouse) or `about`. With Settings already open, its tab goes to the section. |
| `mini://bookmarks` | The [Bookmarks](#bookmarks) page (**⇧⌘B**) |
| `mini://history` | The [History](#history) page (**⇧⌘H**) |
| `mini://downloads` | The [Downloads](#downloads) page (**⇧⌘J**) |
| `mini://whatsnew` | What's New: the changelog for this version |

**Pages Mini opens itself.** You'll see these in the address field. They also work typed, given what they need after `?` (URL-encoded):

| Address | What it is |
|---|---|
| `mini://error?ec=code&url=address` | The page shown when a site can't be loaded. `ec` is Chromium's network error code (`-105` is "Server not found"), `url` the address that failed, which **Try again** reloads. |
| `mini://pdfViewer?url=address` | The PDF viewer, showing the PDF at `url`. The capital V matters. |
| `mini://app/reader/index.html?url=address` | [Reader View](#reading-and-translating) of the article at `url`. It has no short form. |
| `mini://sessionRestoreError?backupLoc=path` | Shown when your saved tabs couldn't be restored. `backupLoc` is where a copy of them was kept. |
| `mini://newtab` | An empty new tab: a blank page, behind the new tab page and address field |

**Parts of Mini's window.** These are drawn as pages but aren't meant to be opened in a tab, where they show nothing useful: `mini://dialog` (Mini's dialogs), `mini://tooltip` (its tooltips), `mini://permissionToast` (a site asking for the camera, microphone, location or notifications), `mini://paneControls` and `mini://paneLabel` (a split's controls and label), `mini://paneQuestion` (a page's `alert()`, `confirm()` and `prompt()`), `mini://swipe` (the back and forward swipe) and `mini://translateService` (page translation, run out of sight).

Only `mini://app/…` is served. Any other host is refused, and so is any path that leads outside Mini's own files.

## Tabs

- **New tab:** ⌘T, or the + (across the top it appears when the pointer is on the bar). **Private tab:** ⇧⌘P.
- **Close:** ⌘W; **reopen the last closed:** ⇧⌘T. **Duplicate:** ⇧⌘D.
- **Switch:** ⌥⌘← and ⌥⌘→ (or ⌃Tab), ⌘1 to ⌘8 for the first eight, ⌘9 for the last.
- **Move:** drag a tab, or ⌥⇧⌘← and ⌥⇧⌘→.
- **Pick several:** ⌘-click or ⇧-click tabs, then right-click: everything in the menu applies to all of them (close, move, mute, open in Split View).
- **Sound:** a speaker shows on a tab that's playing; click it (or ⇧⌘M) to mute.
- **Right-click a tab** for its menu: reload, duplicate, mute, copy its address, move it to another task or window, close others.

**Across the top**, tabs either scroll sideways when there are too many, or (with **Settings › Appearance › Advanced › Scroll the tabs across the top** off) narrow to fit: one too narrow for its title shows its icon alone. **Tab backgrounds** gives each tab a faint tile and the one you're on a thin edge.

**Tabs that aren't loaded** (not opened since Mini started, or put to sleep) show their icon faded; it comes back to colour when you go to the tab. **Settings › Tabs › Advanced › Dim tabs that aren't loaded** turns this off.

## Split View

Two to four pages side by side in one window.

- **⌥⌘N** splits the current tab with a new one; **⌥-click** a tab to put it beside the one you're on; or drag a tab onto the edge of the page.
- Drag the line between pages to resize them; double-click it to make them even.
- **⌃⌘←** and **⌃⌘→** move the keyboard between the pages.
- Each page has small controls over it (close, swap, take it out of the split); **Settings › Tabs › Controls over a page in Split View** hides them.
- The tabs of a split show as one group in the tab list.

## Tasks

A task is a set of tabs of its own, for a project or a part of your day, like a separate window inside Mini.

- **⌘N** makes a new task (you name it in place); **⌘]** and **⌘[** switch between them; **⇧⌘E** opens the task menu.
- The task menu lists every task with its icon; it also renames the current one, changes its icon, and closes tasks.
- **Settings › Tabs › In new windows** chooses whether a new window starts a new task or asks which one to show.

## Bookmarks

- **⌘D** bookmarks the page (or removes it); the star in the address field shows whether it is.
- **The bookmarks button** (**⌥⌘B**) opens a popover of every bookmark, with folders that open in place, **Add This Page**, and **Manage Bookmarks…**.
- **The Bookmarks page** (**⇧⌘B**, or `mini://bookmarks`) lists them all with a search field; drag bookmarks onto folders, right-click for Open in New Tab, New Window, Split View or Private Tab, Rename, Edit Address, Copy Link, Move To and Remove. At its foot, **Bring in** imports from Chrome, Brave, Edge, Vivaldi, Arc, Opera, Safari or Search on this Mac, or from a bookmarks file.

## History

**The History page** (**⇧⌘H**, the View menu, or `mini://history`) lists every page you've visited, newest first, under **Today**, **Yesterday** and then the date, with each site and the time.

- Type in its field to find a page by title or address.
- Click to open a page in that tab; ⌘-click (or the middle button) to open it in a new tab behind.
- Right-click for **Open in New Tab**, **Copy Link** and **Remove From History**.
- **Clear History…** at the foot removes everything, after asking. Bookmarks stay.

## Downloads

**The downloads button** appears in the bar beside bookmarks when something downloads. Its circle fills in blue as the files come in (a spinning arc while a file's size isn't known), and the arrow gives a small bounce when one finishes.

**The downloads popover** (click the button, or **⌥⌘L**) lists this session's downloads, newest first:

- Each shows its file's icon, its name, and how much has come and about how long is left, with a stop button in its own ring.
- Once done: its size and a magnifier that shows it in Finder. Click to open the file, or drag it out to another app.
- Right-click for **Open**, **Show in Finder**, **Copy Address** and **Remove From List**.
- **Clear** takes away the finished ones. **Show All Downloads** opens the Downloads page.

**The Downloads page** (**⇧⌘J**, or `mini://downloads`) keeps every download across launches until you clear it, in two lists:

- **Current downloads**: each with its progress ("Downloading · 76.2 MB of 276.6 MB"), **Pause** (then **Resume**) and **Cancel**.
- **Completed**: each with the site it came from and how long ago. Click to open the file, drag it out, or use the magnifier at its end to show it in Finder; right-click for Open, Show in Finder, Copy Address and Remove From List. A file that's since been moved or deleted is faded.

**Clear list**, at the foot, empties the list (except downloads still in progress) and leaves the files where they are.

## Extensions

Mini runs Chrome extensions.

- **Install** from the Chrome Web Store: open an extension's page there and choose Add, or paste its address into **Settings › Extensions**.
- **The extensions button** (**⌥⌘X**) opens a popover of your extensions; click one to use it, and pin the ones you use often next to the button.
- **Settings › Extensions** lists them all: turn each on or off, allow it in private tabs, reload or remove it, bring over extensions from Chrome and other browsers on this Mac, load one unpacked from a folder, or use extensions that came inside Safari apps.

## User scripts

User scripts are small JavaScript files of your own that Mini runs inside web pages, to change a site the way you want it: hide a banner, widen a layout, fill in a field, or add a tool you run when you need it. They're for people who write a little JavaScript; for everything else there are [extensions](#extensions).

### Turning them on

1. Open **Settings › Browsing**, then **Advanced**, and turn on **User scripts**.
2. Click **Show script directory**. The folder opens; it's in Mini's profile:
   - Mac: `~/Library/Application Support/Mini/userscripts`
   - Windows: `%APPDATA%\Mini\userscripts`
   - Linux: `~/.config/Mini/userscripts`

Every `.js` (must be saved as `.js`) file in that folder is a script. Mini watches the folder, so a script you add, change or delete takes effect without restarting (reload the page for one that runs by itself).

### A first script, run when you choose

Save this in the folder as `hello.js`:

```js
// ==UserScript==
// @name      Hello
// @run-at    context-menu
// ==/UserScript==
alert('Hello from ' + location.hostname)
```

Open any website, press **⌘L** and type `!run`. **Hello** is in the list; choose it (or type more of its name and press Return), and the page says hello. Because of `@run-at context-menu`, it only runs when you ask: from `!run`, or from **Run userscript** in the page's right-click menu.

With nothing to run, `!run` says why: **User scripts are off** (Return opens Settings where the switch is) or **No user scripts yet** (Return opens the folder).

### A script that runs by itself

Leave out `@run-at` and give it `@match`, and it runs each time a matching page loads. Save this as `example-banner.js`, then open `example.com`:

```js
// ==UserScript==
// @name      Example banner
// @match     *://example.com/*
// @match     *://www.example.com/*
// ==/UserScript==

const banner = document.createElement('div')
banner.textContent = 'Hello from a user script, running on ' + location.hostname
banner.style.cssText = 'position:fixed;top:0;left:0;right:0;padding:8px;background:#2563eb;color:white;font:13px system-ui;text-align:center;z-index:99999'
document.body.appendChild(banner)

const heading = document.querySelector('h1')
if (heading) heading.style.color = '#2563eb'
```

A blue bar appears at the top and the heading turns blue. It runs once the page's content is there, so `document.body` and the page's elements are ready to use.

### The header

The lines between `// ==UserScript==` and `// ==/UserScript==` say what the script is and where it runs. Mini reads these:

| Line | What it does |
| --- | --- |
| `@name Dark mode` | The name `!run` and the right-click menu show. `@name:fr Mode sombre` gives it a name in another language, used when Mini is in that language. Without a name, the file's name is shown. |
| `@match *://example.com/*` | A page it runs on by itself. Repeat the line for more. |
| `@include …` | The same as `@match`. |
| `@exclude *://example.com/admin*` | A page it never runs on by itself, even if it matches. |
| `@run-at context-menu` | Only when you choose it, never by itself. Any other `@run-at` (`document-start`, `document-end`, `document-idle`) runs it as the page loads, at the same moment. |

In a pattern, `*` stands for any text, anywhere in the address: `*://*.wikipedia.org/*` is every Wikipedia page, and `*` alone is every page. A script with no `@match` or `@include` runs on every page.

### Without a header

A file with no header is named for where it runs: `example.com.js` runs on pages at `example.com` (not `www.example.com`; give it a header with a `@match` for each to cover both), and `global.js` runs on every page. `!run` lists it by its file name.

### Good to know

- `!run` lists every script, whatever its `@match`, so any of them can be run on the page you're on.
- Scripts run in the page itself, as if typed into its console: they can read and change the page, and use what the page has. They don't run on Mini's own pages (Settings, History, `mini://…`).
- Tampermonkey's special functions (`GM_getValue`, `GM_xmlhttpRequest` and the rest) aren't there; a script that needs them stops with an error. `@require`, `@resource` and `@grant` are ignored.
- Mini only ever runs files you put in the folder yourself. Read a script before you add one someone else wrote: it can do anything the page can, on every site it matches.
- `bun run start` (development mode) uses its own profile, so its scripts are in `Mini-development/userscripts` instead.

See Min's wiki <a href="https://github.com/minbrowser/min/wiki/userscripts" target="_blank">page</a> for more on `userscripts` and various other community <a href="https://github.com/minbrowser/min/wiki/userscripts#examples" target="_blank">scripts</a> you might find useful.

## Passwords

**Settings › Passwords › Password manager** chooses where Mini fills sign-ins from:

- **Mini's own**, kept in your Mac's keychain. Mini offers to save a sign-in when you use one, and fills it next time. **Saved passwords** lists them, to view, delete, or export.
- **Bitwarden** or **1Password**, through their command-line tools; Mini walks you through connecting them.

**⌘\\** fills the sign-in for the page you're on.

**When Mini asks for your password or Touch ID.** Mini's own passwords are encrypted with a key kept in your Mac's keychain, and Mini reads that key only when a password is actually needed:

- you choose a saved sign-in in the list under a login field, press the key in the field, or press **⌘\\**;
- you show a password in **Saved passwords**, or export them;
- you save, delete or import one.

A page with a login form only learns which accounts you have for it (the list under the field), never a password, and reading that list needs nothing from the keychain. Showing a password or exporting them asks for **Touch ID** first, where the Mac has it. **Ask for Touch ID before filling** (off unless you turn it on) does the same before a password goes into a page: one yes lasts a minute for that site, and ends when the Mac sleeps or locks.

macOS itself may also ask for your login password to let Mini use its keychain key, once for each copy of Mini it hasn't seen. Choose **Always Allow** and it won't ask again for that copy. A copy you build yourself is a new one each time you build it, so expect the question after each build.

## Privacy and blocking

- **Ads and trackers** are blocked before pages load (**Settings › Privacy › Content blocking**), with a level to choose and a list of **Allowed sites** where nothing is blocked. The shield in the address field turns blocking off for the site you're on. See [Content blocking](#content-blocking) for the details and your own filters.
- **Private tabs** (⇧⌘P) keep nothing after they close: no history, cookies or cache.
- **Nothing is sent about you.** Mini has no account, no analytics and no telemetry. The only things it asks the network for itself are search suggestions (from your search engine), site icons, filter list updates, extension updates and its own updates (from GitHub).
- **Proxy**: **Settings › Privacy › Proxy** sends Mini's traffic through a proxy, by manual rules or a configuration (PAC) address.
- **Site permissions** (camera, microphone, location, notifications) are asked for in a small card, and remembered per site.

## Content blocking

**Settings › Privacy › Content blocking** decides what Mini blocks:

- **Ads and trackers**: **Off**, **Third-party** (the default: only what a page loads from other sites, even if a filter matches the site's own requests) or **All**.
- **Allowed sites**: sites where nothing is blocked, separated by commas. The shield in the address field adds or removes the site you're on.
- **Custom filters**: your own filters (below).
- *Advanced:* block every script, or every image, on all sites.

Mini blocks with [EasyList and EasyPrivacy](https://easylist.to/), bundled and kept up to date, plus a short list of its own. It also hides the empty boxes ads leave behind (EasyList's hiding rules), takes ad breaks out of YouTube, and strips tracking parameters (`gclid`, `fbclid` and others) from addresses. The count under **Ads and trackers** is how many requests it has blocked.

### Custom filters

Your own filters live in `customFilters.txt`, in Mini's data folder:

| | |
| --- | --- |
| Mac | `~/Library/Application Support/Mini/customFilters.txt` |
| Windows | `%APPDATA%\Mini\customFilters.txt` |
| Linux | `~/.config/Mini/customFilters.txt` |

(A Mini started with `--development-mode` uses `Mini-development` instead.) You don't need to find it yourself: **Custom filters › Create…** makes the file, with a few examples as notes, and opens it in your text editor; afterwards the buttons are **Edit…** and **Show in Finder**. The row says how many filters the file has.

Write one filter a line, in [Adblock Plus syntax](https://adblockplus.org/filter-cheatsheet). Lines starting with `!` are notes.

```
||ads.example.com^              block everything from ads.example.com
||example.com/banners/*         block addresses that start like this
@@||cdn.example.com^            never block cdn.example.com
example.com##.sticky-banner     hide .sticky-banner on example.com
##.cookie-wall                  hide .cookie-wall on every site
```

- **Saved changes apply at once**: no restart. Pages you open (or reload) afterwards use them.
- **Blocking filters** follow the level: with **Third-party**, a filter matching a site's own requests doesn't block them; choose **All** for that.
- **Hiding rules** (`##`, and `#@#` to undo one of EasyList's) hide parts of pages, as EasyList's own do.
- **Not supported**: regular expressions (`/…/`), a `*` together with `|` or `||`, and the extended rules that need a script in the page (`#?#`, `:has-text()` and the like).
- Custom filters, like the rest, do nothing on **Allowed sites** or while blocking is **Off**.

## Reading and translating

- **Reading mode** (⇧⌘R) shows an article's text alone, in a clean layout that follows light and dark.
- **Translate** a page from its right-click menu (**Translate to…**, then the language). Translation happens on your Mac: the page isn't sent anywhere to be translated.

## Settings

Open Settings with **⌘,** or the settings button. Sections run down the left; the field at the top (**⌘F**) finds any setting by name. Rarely needed options wait under **Advanced** at the foot of a section.

| Section | What's there |
| --- | --- |
| **General** | Language; check for updates; what happens to your tabs when Mini starts; reset all settings (bookmarks, history, passwords, extensions and site permissions stay) |
| **Appearance** | Theme (light, dark, at night, or like the system); where the tabs go (left, right, icons only, top); hide the tabs; the page as a card; glass tab; always show the address bar; dark app icon. *Advanced:* separate title bar; scroll the tabs across the top; tab backgrounds; buttons in the bar |
| **Tabs** | Search field on an empty tab; Split View and its controls; open new tabs in front; ask before closing a window; what a tab shows beside its title (icon, letter, or nothing); tasks in new windows. *Advanced:* dim tabs that aren't loaded |
| **Browsing** | Search engine; suggestions when the field opens and while typing; [custom bangs](#custom-bangs); autoplay. *Advanced:* custom user agent; user scripts |
| **Passwords** | Password manager; saved passwords |
| **Privacy** | Ads and trackers; allowed sites; proxy. *Advanced:* blocking scripts or images |
| **Extensions** | Install, manage and bring over extensions |
| **Keyboard & Mouse** | Every shortcut, each one changeable |
| **About** | Version and build number; updates; feedback; what's new |

## Keyboard shortcuts

Every shortcut below can be changed in **Settings › Keyboard & Mouse**.

| Shortcut | Does |
| --- | --- |
| ⌘L or ⌘K | Address field |
| ⌘T | New tab |
| ⇧⌘P | New private tab |
| ⇧⌘D | Duplicate tab |
| ⌘W | Close tab |
| ⇧⌘T | Reopen closed tab |
| ⌥⌘← / ⌥⌘→ (or ⌃Tab, ⇧⌃Tab) | Previous / next tab |
| ⌘1 … ⌘8, ⌘9 | A tab by place; the last tab |
| ⌥⇧⌘← / ⌥⇧⌘→ | Move tab left / right |
| ⇧⌘M | Mute tab |
| ⌥⌘N | Split View |
| ⌃⌘← / ⌃⌘→ | Keyboard to the left / right page |
| ⌘S | Fold or bring back the tabs |
| ⌘N | New task |
| ⌘[ / ⌘] | Previous / next task |
| ⇧⌘E | Task menu |
| ⇧⌘N | New window |
| ⇧⌘W | Close window |
| ⌥⇧⌘N | Close all tabs |
| ⌘← / ⌘→ | Back / forward |
| ⌘R (or F5) | Reload |
| ⌘F5 | Reload, ignoring the cache |
| ⇧⌘R | Reading mode |
| ⇧⌘C | Copy the page's address |
| ⌘D | Bookmark the page |
| ⌥⌘B | Bookmarks popover |
| ⇧⌘B | Bookmarks page |
| ⇧⌘H | History page |
| ⌥⌘L | Downloads popover |
| ⇧⌘J | Downloads page |
| ⌥⌘X | Extensions popover |
| ⌘\\ | Fill password |
| ⌘E | Run a command (`!`) |
| ⌘Return | Open in a new tab (in the field) |
| ⌘, | Settings |
| ⌘Q | Quit |

## Command line

Mini can be started from a terminal with something to open:

| Argument | What it does |
| --- | --- |
| `Mini <url>` | Opens the address in a new tab: `https://`, `file://`, `mini://` or any other. |
| `Mini <file>` | Opens a local `.html`, `.htm`, `.mht`, `.mhtml` or `.pdf` file. A relative path is taken from the folder you ran the command in. |
| `Mini -s <words>` | Searches the words with your search engine. Quote several words: `-s "moon landing"`. |
| `Mini -v`, `--version` | Prints Mini's and Chromium's versions, then quits. |
| `Mini --development-mode` | Starts a development Mini: the developer menu is on, and its data is kept apart, in a `Mini-development` folder beside Mini's own. |

On a Mac the program is inside the app: `/Applications/Mini.app/Contents/MacOS/Mini -s "moon landing"`. (`open -a Mini https://example.com` also works for addresses.) The command returns at once, leaving Mini running on its own. With a window open, each thing opens in a new tab of the window in front (or in the tab you're on, if it's empty). With no window open, Mini opens one in the task you were last in; a new task is made only if there are none yet.

## Updates

On a Mac, Mini looks for a new version at every launch and then every hour, from this repository's [releases](https://github.com/minie-labs/mini/releases). (On Windows and Linux, download each new version from the Releases page for now.)

- With **Install updates on its own** (**Settings › About**, on unless you turn it off), Mini downloads and checks the new version quietly. **Update ready** then appears: a card at the foot of the tab column, or a pill at the end of the tabs across the top. Click **Restart**, and Mini quits, puts the new version in place and opens again with your tabs as they were. Quitting also installs it, for next time.
- With it off, Mini says **Update available**, and downloads it only when you click **Install**.
- **Mini › Check for Updates…** in the menu bar does the same and follows along: Install Update, Downloading Update…, Restart to Update.
- The card's **×** (or right-click › Hide) hides it until the next version; **Show when an update is ready** hides it altogether.
- An update is installed only if it matches the checksum GitHub publishes for it, is the version it says, and its code signature is intact.
- **Release candidates:** a Mini on a release candidate (`0.1.0-rc.3`) updates to the next candidate; a Mini on a general release (`0.1.0`) takes only general releases.

**Version and build number.** Settings › About and Mini's About window show the version and build number, for example `0.1.0-rc.0 (3453)`. The build number is the count of commits the build was made from, so it only goes up.

## Building from source

You need [Bun](https://bun.sh) 1.4 or later, which installs the packages and runs the scripts, and [Node.js](https://nodejs.org) 22 (22.12 or later; `nvm use` picks it up from `.nvmrc`), which the build scripts run on. For the Mac app you also need Xcode's command-line tools.

```bash
git clone https://github.com/minie-labs/mini.git
cd mini
bun install
bun run start
```

`bun run start` builds Mini and opens it in development mode (its own profile, separate from an installed Mini), rebuilding as you change files; reload the window (⌥⌘R) to see the changes. ^C stops it.

To build the packages:

```bash
bun run buildMacArm        # Mac, Apple Silicon (zip)
bun run buildMacArmDmg     # Mac, Apple Silicon (disk image)
bun run buildMacIntel      # Mac, Intel (zip)
bun run buildMacIntelDmg   # Mac, Intel (disk image)
bun run buildMacArmSigned  # Mac, Apple Silicon, signed with your certificate (zip)
bun run buildMacIntelSigned # Mac, Intel, signed with your certificate (zip)
bun run buildWindows       # Windows
bun run buildDebian        # Debian / Ubuntu
bun run buildRedhat        # Fedora / Red Hat
```


They go into `dist/app`. Mac builds are signed ad hoc (not with a Developer ID), which is enough to run them and for updates to verify them.

But an ad hoc build is a new app to macOS each time: it asks again to let Mini use its keychain key (passwords and cookies), and for permissions in System Settings. The **Signed** builds sign with a certificate in your keychain instead, so **Always Allow** and those permissions carry over from one build to the next. They use the first **Developer ID Application** certificate, or else the first **Apple Development** one (Xcode › Settings › Accounts makes one). To choose, set `MINI_SIGN_IDENTITY` to the certificate's name or its SHA-1, as `security find-identity -v -p codesigning` lists them.

## How the code is laid out

Mini is an [Electron](https://www.electronjs.org) app. The parts:

| Where | What |
| --- | --- |
| `main/` | The main process: windows, the page views, menus, downloads, extensions, the updater (`miniUpdater.js`), Mini's own dialogs and the `mini://` protocol. Bundled into `main.build.js`. |
| `js/` | The browser UI, the page behind every window that draws the tabs, the address field and the popovers. Bundled into `dist/bundle.js`. |
| `js/navbar/` | The tab bar and everything in it: tabs, the bookmarks, extensions and downloads popovers, the update card. |
| `js/preload/` | What runs inside web pages: password fill, reader detection, translation, and the bridges for Mini's own pages. |
| `pages/` | Mini's own pages: Settings, Bookmarks, History, Downloads, the new tab page and more. |
| `css/` | The browser UI's styles. |
| `localization/` | Every piece of text, in each language; `en-US.json` is the source. |
| `scripts/` | Building and packaging. |
| `ext/` | Third-party code and data Mini includes: filter lists, icons, translation models. |

To change a piece of text, edit `localization/languages/en-US.json`. Icons are drawn with [Hugeicons](https://hugeicons.com) (see [NOTICE](../NOTICE)); `scripts/buildIcons.mjs` turns them into Mini's icon set.

Mini is built on [Min](https://github.com/minbrowser/min) and licensed under the [Apache License 2.0](../LICENSE.txt).
