import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import FixedUI from '../layout/FixedUI.jsx';
import PlanetBackdrop from '../layout/PlanetBackdrop.jsx';
import SectionHead from '../common/SectionHead.jsx';
import Reveal from '../common/Reveal.jsx';
import styles from './ResumePage.module.css';

const PDF_FILENAME = { zh: '張溦珊-履歷.pdf', en: 'Chang-Wei-Shan-Resume.pdf' };

export default function ResumePage() {
  const { t, i18n } = useTranslation();
  const jobs = t('resume.jobs', { returnObjects: true });
  const skillGroups = t('resume.skillGroups', { returnObjects: true });
  const impactRows = t('resume.impact.rows', { returnObjects: true });
  const lang = i18n.language === 'en' ? 'en' : 'zh';
  return (
    <motion.main
      className={styles.page}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <FixedUI showGithub={false} />
      <Reveal as="header" className={styles.header}>
        <div className={styles.titleRow}>
          <h1 className={styles.name}>
            {t('resume.title')}
            <span className={styles.dot}>。</span>
          </h1>
          <a
            className={styles.download}
            href={`${import.meta.env.BASE_URL}resume-${lang}.pdf`}
            download={PDF_FILENAME[lang]}
          >
            ↓ {t('resume.download')}
          </a>
        </div>
        <p className={styles.subtitle}>{t('resume.subtitle')}</p>
        <div className={styles.contact}>
          <a href={`mailto:${t('contact.email')}`}>{t('contact.email')}</a>
          <a href="https://github.com/Gexianss" target="_blank" rel="noreferrer">
            {t('contact.github')}
          </a>
        </div>
        <p className={styles.summary}>{t('resume.summary')}</p>
      </Reveal>

      <SectionHead zh={t('resume.impact.title')} en="Impact" />
      <Reveal>
        <table className={`${styles.skills} ${styles.impact}`}>
          <thead>
            <tr>
              <th>{t('resume.impact.task')}</th>
              <th>{t('resume.impact.before')}</th>
              <th>{t('resume.impact.after')}</th>
            </tr>
          </thead>
          <tbody>
            {impactRows.map((row) => (
              <tr key={row.task}>
                <td>{row.task}</td>
                <td>{row.before}</td>
                <td className={styles.after}>{row.after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>

      <SectionHead zh={t('resume.zh')} en="Experience" />
      <div className={styles.timeline}>
        {jobs.map((job, i) => (
          <Reveal as="article" key={job.company} className={styles.job} delay={i * 0.06}>
            <div className={styles.period}>{job.period}</div>
            <div>
              <h2 className={styles.jobTitle}>{job.title}</h2>
              <div className={styles.company}>{job.company}</div>
              <ul className={styles.points}>
                {job.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>

      <SectionHead zh="技能" en="Skills" />
      <Reveal>
        <table className={styles.skills}>
          <tbody>
            {skillGroups.map((g, i) => (
              <Fragment key={g.name}>
                {g.area !== skillGroups[i - 1]?.area && (
                  <tr>
                    <th colSpan={2} scope="colgroup" className={styles.area}>
                      {g.area}
                    </th>
                  </tr>
                )}
                <tr>
                  <th scope="row">{g.name}</th>
                  <td>
                    {g.items}
                    {g.note && <div className={styles.note}>{g.note}</div>}
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </Reveal>
      <PlanetBackdrop />
    </motion.main>
  );
}
