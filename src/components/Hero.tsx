
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const headline = [
  "Hola, este es el espacio",
  "para registrar el avance",
  "de la produccion.",
  "Gracias"
];

const subtitle = "Recuerde realizar el registro todos los dias a las 4:30 pm.";

const Hero = () => {
  const [displayText, setDisplayText] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const fullText = headline.join("\n");
    let i = 0;

    const interval = setInterval(() => {
      if (i < fullText.length) {
        setDisplayText(fullText.slice(0, i + 1));
        i++;
      } else {
        clearInterval(interval);
        setTimeout(() => setDone(true), 400);
      }
    }, 75);

    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative z-10 flex flex-1 flex-col items-center justify-center overflow-hidden py-24">


      <div className="relative z-10 w-3/5 max-w-4xl mx-auto flex flex-col items-center justify-center text-center">

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="mb-8 w-full text-center"
        >
          <h1
            className="font-display font-semibold leading-[1.1] tracking-[-0.03em] text-foreground text-center"
            style={{ fontSize: "clamp(1.5rem, 4vw, 4.5rem)" }}
          >
            {displayText.split("\n").map((line, i, arr) => (
              <span
                key={i}
                className="block whitespace-nowrap text-center"
              >
                {line}
                {i === arr.length - 1 && (
                  <span className="cursor-blink text-foreground">|</span>
                )}
              </span>
            ))}
          </h1>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: done ? 1 : 0 }}
          transition={{ duration: 0.5 }}
          className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed text-center"
        >
          {subtitle}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: done ? 1 : 0, y: done ? 0 : 10 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full"
        >
          <Link
            to="/registro"
            className="inline-flex items-center gap-2 rounded-md border border-black/10 bg-primary px-6 py-2.5 text-[15px] font-semibold text-primary-foreground shadow-[0_1px_0_rgba(31,35,40,0.1)] hover:bg-[#1c8139] transition-colors"
          >
            Comenzar ahora
          </Link>
        </motion.div>

      </div>
    </section>
  );
};

export default Hero;
