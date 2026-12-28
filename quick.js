// 30-second view: five facts, the resume and contact details in one pop-up.
{
  const quick = document.querySelector('#quick');
  document.querySelector('.quick-open').addEventListener('click', () => {
    quick.showModal();
    quick.scrollTop = 0;
  });
  quick.querySelector('.x').addEventListener('click', () => quick.close());
  // A press on the dimmed page around it also closes it.
  quick.addEventListener('pointerdown', (e) => {
    const r = quick.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) quick.close();
  });
}
