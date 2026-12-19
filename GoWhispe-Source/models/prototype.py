"""GW-02 endurance body. Executed by build_formula.py -- GW-02 in Blender."""
paint=mat('Atlantic teal','00899f',.49,.21)
lime=mat('Citron','d9ff29',.23,.23,.24)
carbon=mat('Blue carbon','162638',.42,.29)
window=mat('Smoked sapphire','122541',.52,.14)
lamp=mat('Laser ice','a9ffff',.15,.14,3)
# Continuous centre spine with a short, tapered nose and a high rear deck.
loft('Keel',black,[(-9.85,3.4,1,1.45),(-7,3.39,.34,1.38),(-3,5.83,.29,.65),(3.5,5.78,.29,.64),(5,3.29,.32,.8),(9,3.34,.39,.84),(10.78,3.77,.39,.64)],ex=.23)
loft('Teardrop monocoque',paint,[(-9.89,3.6,1.24,2.55),(-8.4,3.6,1.05,2.93),(-6,3.45,.71,3.09),(-4.18,3.45,.6,3.18),(-2.7,3.5,.45,3.06),(-.5,3.45,.49,2.83),(2.8,3.5,.47,2.62),(4.2,3.4,.43,2.35),(6.44,2.94,.42,1.89),(8.24,2.84,.42,1.59),(10.05,2.25,.4,1.06),(10.76,1.58,.49,.81)],ex=.48)
loft('Panoramic canopy',window,[(-5.5,.86,2.63,3.29),(-4.17,1.55,2.67,3.89),(-2.78,1.93,2.63,4.65),(-1.56,2.09,2.64,4.94),(-.38,2.16,2.58,5.02),(.67,2.18,2.55,4.93),(1.66,2.14,2.51,4.56),(2.67,1.98,2.43,3.95),(3.65,1.65,2.31,3.28),(4.42,1.16,2.18,2.65),(4.9,.66,2.05,2.17)],32,.82)
loft('Roof shell',white,[(-5.4,.83,3.02,3.4),(-3.21,1.44,3.65,4.57),(-2.09,1.54,4.09,4.99),(-.8,1.55,4.43,5.12),(.32,1.46,4.62,5.09),(1.04,1.23,4.69,4.93)],ex=.72)
loft('Ram air',carbon,[(-4.87,.34,3.32,3.79),(-2.7,.57,4.62,4.95),(-1.33,.62,4.92,5.34),(-.65,.58,5,5.37)],ex=.48)
oval('Scoop mouth',dark,(0,5.19,-.63),(.49,.122,.05))
loft('Shark fin',paint,[(-9.42,.052,2.11,3.58),(-8,.058,2.51,3.86),(-5.53,.074,2.92,4.44),(-3.18,.091,3.19,4.78),(-1.91,.106,4.64,4.96)],ex=.28)
rail(lime,[(0,3.57,-9.42),(0,3.86,-8),(0,4.44,-5.53),(0,4.78,-3.18)],.06)
loft('Bonnet flash',lime,[(4.64,.43,2.04,2.30),(6.44,.37,1.79,1.94),(8.24,.29,1.46,1.64),(10.05,.17,.98,1.11),(10.75,.1,.75,.86)],ex=.36)
for d in [-1,1]:
    def path(pts):return [(x*d,y,z) for x,y,z in pts]
    # Match hoop sections to the glass loft to keep the trim flush.
    for z,w,lo,hi,trim in [(.67,2.18,2.55,4.93,paint),(-2.78,1.93,2.63,4.65,white)]:
        points=[]
        for j in range(21):
            a=(j-8)*pi/25
            points.append((w*cos(a)**.82,(lo+hi+(hi-lo)*math.copysign(abs(sin(a))**.82,a))/2,z))
        rail(trim,path(points),.071,'Canopy hoop')
    rod(black,*path([(2.63,2.36,3.1),(3.79,3.36,2.74)]),.074)
    oval('Mirror cap',lime,(d*3.86,3.39,2.73),(.46,.17,.31))
    # Stations leave an open arch under the fender. The underside clears the turning tyre envelope.
    for front in [True,False]:
        z=6.36 if front else -6.86
        m=1 if front else -1
        stations=[(-3.22,.58,2.66,1.34),(-2.42,.52,3.29,1.49),(-1.99,1.41,3.59,1.5),(-1.85,2.19,3.71,1.5),(-1.45,2.86,3.85,1.52),(-.88,3.31,3.96,1.55),(0,3.54,4.01,1.55),(.87,3.31,3.94,1.55),(1.41,2.91,3.82,1.55),(1.83,2.24,3.61,1.54),(2.04,1.48,3.41,1.53),(2.37,.51,3.12,1.52)]
        stations+=([(3.38,.48,2.27,1.49),(4.06,.44,1.33,1.35),(4.38,.45,.78,1.18)] if front else [(3.12,1.01,2.81,1.5)])
        loft('Enclosed wheel arch',white if front else paint,[(z+m*u,w,lo,hi,d*4.89) for u,lo,hi,w in stations],32,.32)
        loft('Wheelhouse inner panel',white if front else paint,[(z+m*u,.42,.61,hi-.09,d*3.66) for u,lo,hi,w in stations[:-1]],ex=.35)
        loft('Arch liner',dark,[(z+m*u,.074,.57,hi-.22,d*4.08) for u,lo,hi,w in stations[1:-1]],ex=.26)
        rail(carbon,path([(4.89+w*.953,lo+.08,z+m*u) for u,lo,hi,w in stations[1:11]]),.072,'Arch piping')
        for i in range(4):
            box('Fender vent',carbon,(d*4.87,4.026-.026*i,-m*.24*i+z),(1.27,.083,.128),.039)
    loft('Lamp pocket',carbon,[(8.42,.93,2.96,3.46,4.9*d),(8.87,1.04,2.61,3.09,4.9*d),(9.68,.88,2.02,2.36,4.9*d),(10.18,.72,1.39,1.78,4.9*d)],ex=.37)
    for i in range(3):
        u=i*.32
        rail(lamp,path([(4.21+u*.13,2.97-u,9.03+u),(4.94,2.93-u,9.14+u),(5.63-u*.12,3.05-u,8.99+u)]),.064,'Triple running lamp')
    loft('Nose bridge',carbon,[(4.23,.53,.51,2.19,d*3.31),(6.36,.61,.51,1.89,d*3.24),(8.31,.63,.47,1.58,d*3.18),(10.32,.88,.42,.83,d*2.81)],ex=.38)
    loft('Front brake canal',dark,[(8.08,.41,.55,1.52,d*3.13),(9.86,.69,.51,1.04,d*2.97),(10.31,.78,.47,.95,d*2.94)],ex=.43)
    for j in range(5):box('Rear louvre',carbon,(2.24*d,3.13-j*.036,-5.61-j*.56),(1.61,.1,.27))
    box('Tail mask',dark,(d*3.12,2.17,-9.96),(5.98,.79,.18),.085)
    rail(red,path([(.42,2.36,-10.07),(4.85,2.36,-10.07),(6.01,2.51,-10.07),(5.44,2.02,-10.07),(4.63,2.02,-10.07)]),.064,'Ribbon LED')
    rod(black,*path([(1.97,2.58,-8.04),(1.97,4.13,-9.22)]),.107)
    rod(silver,*path([(1.09,1.7,-9.01),(1.09,1.68,-10.15)]),.29)
    rod(dark,*path([(1.09,1.68,-10.14),(1.09,1.68,-10.18)]),.219)
for variant in range(3):
    parent=group(['Nose0','NoseWing','Nose2'][variant])
    foil('Chin splitter',carbon,(0,.39,10.13),11.92+.37*variant,2.67,.126,.47)
    for d in [-1,1]:
        for j in range(variant):
            foil('Dive plane',lime if j==0 else carbon,(d*5.37,.82+.41*j,10.67-.29*j),2.13,.87,.13,.08,.094)
    parent=group('Pod'+str(variant))
    for d in [-1,1]:
        x=d*(4.26+.16*variant)
        loft('Sculpted flank',paint,[(z,w+.14*variant,a,b,x) for z,w,a,b in [(-4.15,1.24,.64,2.99),(-3.11,1.35,.51,2.87),(-2.14,1.21,.57,2.61),(-.32,.93,.63,2.28),(1.5,1.05,.58,2.33),(3.9,1.24,.57,2.77)]],ex=.45)
        loft('Cooling inlet',dark,[(-2.93,.31,.62,2.53,d*5.57),(-1.92,.53,.64,2.28,d*5.28),(-.54,.3,.65,1.43,d*5.26),(.35,.12,.66,.73,d*5.26)],ex=.44)
        rail(lime,path([(5.93,.57,3.73),(5.91,.51,.71),(5.93,.78,-1.6),(6.05,1.96,-3.37)]),.094)
        if variant==2:box('Turning vane',white,(d*6.09,1.26,-1.76),(.12,1.29,2.79))
parent=body