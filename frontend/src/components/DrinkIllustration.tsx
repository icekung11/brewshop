interface DrinkPalette {
  bg: string;
  cup: string;
  liquid: string;
  accent: string;
}

function getArtPalette(name: string): DrinkPalette {
  const key = name.toLowerCase();
  if (key.includes('matcha') || key.includes('มัทฉะ') || key.includes('ชาเขียว')) {
    return { bg: '#DCE5C8', cup: '#4F5D37', liquid: '#65734B', accent: '#F7FAF0' };
  }
  if (key.includes('yuzu') || key.includes('ยูซุ') || key.includes('มะนาว')) {
    return { bg: '#F5E3BD', cup: '#7C2D12', liquid: '#D97706', accent: '#FFFBEB' };
  }
  if (key.includes('โกโก้') || key.includes('cocoa') || key.includes('choc')) {
    return { bg: '#E3D4C6', cup: '#2B1A17', liquid: '#5D4037', accent: '#FBF6F0' };
  }
  if (key.includes('croissant') || key.includes('bakery') || key.includes('ครัวซองต์')) {
    return { bg: '#EEDBC3', cup: '#78350F', liquid: '#B45309', accent: '#FEF3C7' };
  }
  if (key.includes('americano') || key.includes('อเมริกาโน่') || key.includes('เอสเพรสโซ')) {
    return { bg: '#DFD4C7', cup: '#241C18', liquid: '#3E2723', accent: '#F5EFE8' };
  }
  return { bg: '#E6DBC9', cup: '#39251F', liquid: '#795548', accent: '#FFFDF9' };
}

interface DrinkIllustrationProps {
  name: string;
  large?: boolean;
}

export function DrinkIllustration({ name, large = false }: DrinkIllustrationProps) {
  const palette = getArtPalette(name);
  const prefix = large ? 'ภาพประกอบสินค้า' : 'ภาพประกอบเมนู';

  return (
    <svg
      viewBox="0 0 400 300"
      role="img"
      aria-label={`${prefix} ${name}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="400" height="300" fill={palette.bg} />
      <circle cx="200" cy="150" r="96" fill={palette.accent} opacity="0.55" />
      <path
        d="M142 96H258L244 226C243 234 236 240 228 240H172C164 240 157 234 156 226L142 96Z"
        fill={palette.cup}
      />
      <path
        d="M150 132H250L241 218C240 225 234 230 227 230H173C166 230 160 225 159 218L150 132Z"
        fill={palette.liquid}
      />
      <rect
        x="132"
        y="84"
        width="136"
        height="14"
        rx="7"
        fill="#FFFFFF"
        stroke={palette.cup}
        strokeWidth="3"
      />
      <rect x="195" y="42" width="10" height="44" rx="5" fill={palette.cup} />
      <circle cx="176" cy="112" r="10" fill="#FFFFFF" opacity="0.7" />
      <circle cx="218" cy="116" r="12" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
}

export function HeroVisual() {
  return (
    <svg
      viewBox="0 0 480 360"
      role="img"
      aria-label="ภาพประกอบแก้วกาแฟพิเศษ BrewSpace"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="480" height="360" fill="#EFE8DC" />
      <circle cx="240" cy="180" r="128" fill="#F8F4ED" />
      <ellipse cx="240" cy="270" rx="112" ry="18" fill="#DED6CC" />
      <path
        d="M158 134H310V208C310 242 282 268 248 268H220C186 268 158 242 158 208V134Z"
        fill="#3E2723"
      />
      <path
        d="M310 154H332C349 154 362 167 362 184C362 201 349 214 332 214H310"
        fill="none"
        stroke="#3E2723"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <ellipse cx="234" cy="134" rx="76" ry="14" fill="#FFFFFF" />
      <ellipse cx="234" cy="134" rx="64" ry="10" fill="#8D6E63" />
      <path
        d="M210 134C218 126 250 126 258 134"
        stroke="#F8F4ED"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M196 92C196 74 214 74 214 56M236 86C236 68 254 68 254 50M274 94C274 78 290 78 290 62"
        stroke="#65734B"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
