// עדכון גרסה: GitHub Pages מאפשר לדפדפן לשמור את העמוד עד 10 דקות.
// בודקים אם באתר יש גרסה חדשה יותר מזו שרצה עכשיו, ואם כן טוענים מחדש
const VERSION = new URL(import.meta.url).searchParams.get('v');
export async function checkUpdate(){
  try {
    const html = await (await fetch('index.html', {cache: 'no-store'})).text();
    const live = html.match(/js\/main\.js\?v=(\d+)/)?.[1];
    if (live && VERSION && live !== VERSION && sessionStorage.getItem('reloadedFor') !== live){
      sessionStorage.setItem('reloadedFor', live);   // פעם אחת לכל גרסה, כדי לא להיתקע בלולאה
      location.reload();
    }
  } catch(e){}
}
